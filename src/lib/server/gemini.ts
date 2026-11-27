/**
 * Server-only Gemini calls for the API routes (Ask Evy). Never import this from app code: it reads GEMINI_API_KEY,
 * which stays on the server. Ported from Bubblie's and CarMind's `lib/server/gemini` (model chain, rest after a
 * refusal, a time budget, refusals sorted into what the app can act on).
 *
 * Server settings, read when a request arrives (never EXPO_PUBLIC_): `.env` for the dev server, EAS Hosting
 * variables for the deployed one.
 *   GEMINI_API_KEY       the owner's key. **Not to be used until the owner says so** (CLAUDE.md); without it the
 *                        route answers `not_configured` and nothing is called.
 *   GEMINI_MODELS        optional comma-separated chain for the structured modes, tried in order while one is busy
 *   GEMINI_CHAT_MODELS   optional chain for Evy's free chat; defaults to best first
 */

/**
 * The chains are CarMind's current ones (2026-11-22), pinned names so the bill can't jump when Google moves an alias.
 * Cheapest first for the structured modes; the free chat gets the best model first with the cheaper ones as backups.
 * A model Google doesn't serve (404) is skipped like a busy one.
 */
const DEFAULT_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash'];
const CHAT_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
export type ModelChain = 'default' | 'chat';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

/** One request may take at most this long; the whole answer must fit in TOTAL_BUDGET_MS. */
const ATTEMPT_TIMEOUT_MS = 20_000;
const TOTAL_BUDGET_MS = 30_000;
const MIN_ATTEMPT_MS = 2_500;
export const TIMED_OUT = 504;
/** A model that just said it's busy is skipped for a while (per server instance, memory only). */
const BUSY_COOLDOWN_MS = 60_000;
const DAILY_COOLDOWN_MS = 30 * 60_000;
const modelResting = new Map<string, number>();

export type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
};

export type GeminiRefusal = 'location' | 'key' | 'billing' | 'permission' | 'bad_request' | 'other';

export type GeminiResult = {
  status: number;
  data?: GeminiResponse;
  daily?: boolean;
  model?: string;
  refusal?: GeminiRefusal;
  googleStatus?: string;
  googleReason?: string;
};

type GoogleError = { error?: { status?: string; message?: string; details?: { reason?: string; violations?: { quotaId?: string }[] }[] } };

/** The key, or undefined when unset or blank (the route then answers `not_configured`). Never logged. */
export function geminiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? key : undefined;
}

function modelChain(chain: ModelChain): string[] {
  const listed = ((chain === 'chat' ? process.env.GEMINI_CHAT_MODELS : process.env.GEMINI_MODELS) ?? '')
    .split(',')
    .map((model) => model.trim())
    .filter(Boolean);
  return listed.length > 0 ? listed : chain === 'chat' ? CHAT_MODELS : DEFAULT_MODELS;
}

function isDailyQuota(body: GoogleError | null): boolean {
  return (body?.error?.details ?? []).some((detail) => detail.violations?.some((violation) => /PerDay/i.test(violation.quotaId ?? '')));
}

/** Sorts Google's refusal into what the app can act on. The message is read here, never passed on. */
function refusalOf(status: number, body: GoogleError | null): GeminiRefusal {
  const message = body?.error?.message ?? '';
  const reasons = (body?.error?.details ?? []).map((detail) => detail.reason ?? '');
  if (/location is not supported|not available in your country/i.test(message)) return 'location';
  if (reasons.some((reason) => /API_KEY/.test(reason)) || /api key/i.test(message)) return 'key';
  if (status === 402 || /billing/i.test(message)) return 'billing';
  if (status === 403 || body?.error?.status === 'PERMISSION_DENIED') return 'permission';
  if (status === 400) return 'bad_request';
  return 'other';
}

async function callModel(apiKey: string, model: string, body: Record<string, unknown>, deadline: number): Promise<GeminiResult> {
  const timeLeft = Math.min(ATTEMPT_TIMEOUT_MS, deadline - Date.now());
  if (timeLeft <= 0) return { status: TIMED_OUT, model };
  let response: Response;
  try {
    response = await fetch(`${GEMINI_URL}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeLeft),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) return { status: TIMED_OUT, model };
    return { status: 503, model };
  }
  if (response.ok) {
    const data = (await response.json().catch(() => null)) as GeminiResponse | null;
    return data ? { status: 200, model, data } : { status: 502, model, refusal: 'other' };
  }
  const failure = (await response.json().catch(() => null)) as GoogleError | null;
  if (response.status === 429) return { status: 429, model, daily: isDailyQuota(failure) };
  return {
    status: response.status,
    model,
    refusal: refusalOf(response.status, failure),
    googleStatus: failure?.error?.status,
    googleReason: failure?.error?.details?.find((detail) => detail.reason)?.reason,
  };
}

// 404: this model name isn't served (to this key or any more): the next one in the chain answers instead.
const isBusy = (status: number) => status === 429 || status === 503 || status === 500 || status === 404 || status === TIMED_OUT;

/** Asks each model in the chain in turn while one is busy, skipping any that's resting, until one answers. */
export async function callGemini(apiKey: string, body: Record<string, unknown>, models: ModelChain = 'default'): Promise<GeminiResult> {
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  const now = Date.now();
  const chain = modelChain(models);
  const awake = chain.filter((model) => (modelResting.get(model) ?? 0) <= now);
  const order = awake.length > 0 ? awake : chain;
  let result: GeminiResult = { status: TIMED_OUT };
  for (const model of order) {
    if (deadline - Date.now() < MIN_ATTEMPT_MS) break;
    result = await callModel(apiKey, model, body, deadline);
    if (!isBusy(result.status)) {
      modelResting.delete(model);
      break;
    }
    modelResting.set(model, Date.now() + (result.daily ? DAILY_COOLDOWN_MS : BUSY_COOLDOWN_MS));
  }
  return result;
}

/** For tests: wakes every model. */
export function resetModelRest(): void {
  modelResting.clear();
}

/** The answer's text (thinking parts left out). */
export function replyText(data: GeminiResponse | undefined): string {
  return (data?.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => !part.thought && part.text)
    .map((part) => part.text)
    .join('')
    .trim();
}

/** What a failed call means for the app: `busy` (try again soon) or `unavailable` (nothing to retry: key, billing, region). */
export function geminiFailure(result: GeminiResult): { code: 'busy' | 'unavailable' | 'unknown'; status: number } {
  // One line per failure in the server's logs: route, model and Google's codes only. Never the person's words or the key.
  console.error(
    JSON.stringify({
      event: 'gemini_failed',
      route: 'companion',
      model: result.model ?? null,
      httpStatus: result.status,
      googleStatus: result.googleStatus ?? null,
      googleReason: result.googleReason ?? null,
      refusal: result.refusal ?? null,
      daily: result.daily ?? false,
    }),
  );
  if (result.refusal === 'location' || result.status === 400 || result.status === 401 || result.status === 402 || result.status === 403) return { code: 'unavailable', status: 503 };
  if (isBusy(result.status)) return { code: 'busy', status: 503 };
  return { code: 'unknown', status: 502 };
}
