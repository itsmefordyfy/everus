/**
 * Ask Evy: the AI companion's server route (Expo Router API route; deployed with EAS Hosting). The only code that
 * sees the Gemini key and the Supabase secret. Built and tested with a fake Gemini; **the owner's key is not used
 * until the owner says so** (CLAUDE.md).
 *
 * Env (server-only, never EXPO_PUBLIC_):
 *   GEMINI_API_KEY                 the owner's Gemini key
 *   SUPABASE_URL                   the shared project's URL (EXPO_PUBLIC_SUPABASE_URL is read as a fallback; not secret)
 *   SUPABASE_SECRET_KEY            the secret key: confirms the caller's token, reads the couple, counts usage
 *   GEMINI_MODELS / GEMINI_CHAT_MODELS  optional model chains (lib/server/gemini)
 *   EVERUS_AI_DAILY_LIMIT          optional override of the couple's fair use (100 requests a UTC day)
 *   EVERUS_AI_FREE_LIMIT           optional override of the free messages a person without Pro gets in all (3)
 * Without the key or Supabase the route answers 503 `not_configured` and calls nothing.
 *
 * Each request: the caller's Supabase access token (Authorization: Bearer) → the user Supabase confirms → their
 * `everus_members` row (couple, member) → the couple's `ai_until` (EverUs AI, written by api/couple after RevenueCat
 * confirmed the payer) → for a check-in summary, both partners' consent rows → `everus_ai_take` (fair use) → Gemini
 * → the reply checked (`features/companion/lib/parse`). Nothing the person wrote is logged.
 *
 * Without Pro (owner, 2026-11-23, as CarMind's Free): the free chat only, 3 messages in all per person, linked or not
 * (`everus_ai_free_*`, keyed by the Supabase user). Each message is reserved before Gemini is asked, given back if
 * Gemini can't answer, and counted for good once the answer is delivered; the same question asked again reuses its
 * message. `{ mode: 'usage' }` answers `{ quota }` without counting anything. Every answer carries `quota`.
 */
import { buildCompanionPrompt } from '@/features/companion/lib/prompts';
import { parseCompanionReply } from '@/features/companion/lib/parse';
import {
  AI_DAILY_LIMIT,
  AI_FREE_MESSAGE_LIMIT,
  aiPlanActive,
  CAPS,
  consentRowId,
  freeMessageUnit,
  type CompanionErrorCode,
  type CompanionQuota,
  type CompanionUsage,
  validateCompanionRequest,
} from '@/features/companion/lib/protocol';
import { callGemini, geminiFailure, geminiKey, replyText } from '@/lib/server/gemini';
import { serviceRpc, serviceSelect, supabaseAdminConfigured, userFromToken } from '@/lib/server/supabase-admin';

const STATUS: Record<CompanionErrorCode, number> = {
  not_configured: 503,
  not_signed_in: 401,
  not_linked: 403,
  no_plan: 403,
  consent_required: 403,
  limit: 429,
  free_limit: 429,
  bad_request: 400,
  busy: 503,
  unavailable: 503,
  bad_reply: 502,
  unknown: 502,
  offline: 503,
  timeout: 504,
};

function fail(error: CompanionErrorCode, extra: { usage?: CompanionUsage; quota?: CompanionQuota; status?: number } = {}): Response {
  return Response.json({ error, ...(extra.usage ? { usage: extra.usage } : {}), ...(extra.quota ? { quota: extra.quota } : {}) }, { status: extra.status ?? STATUS[error] });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function bearerToken(request: Request): string | null {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(\S{10,4096})$/i.exec(header.trim());
  return match ? match[1] : null;
}

function dailyLimit(): number {
  const parsed = Number.parseInt(process.env.EVERUS_AI_DAILY_LIMIT ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : AI_DAILY_LIMIT;
}

function freeLimit(): number {
  const parsed = Number.parseInt(process.env.EVERUS_AI_FREE_LIMIT ?? '', 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : AI_FREE_MESSAGE_LIMIT;
}

type Member = { couple_id: string; member_id: string };

/** Who is asking: the confirmed user, their couple (if any), and whether that couple has EverUs Pro now. */
type Caller = { userId: string; member: Member | null; pro: boolean };

/** Null: the token isn't a user Supabase confirms. Throws when Supabase can't be read. */
async function callerOf(token: string): Promise<Caller | null> {
  const user = await userFromToken(token);
  if (!user) return null;
  const [found] = await serviceSelect<Member>(`everus_members?select=couple_id,member_id&user_id=eq.${user.id}`);
  const member = found && typeof found.couple_id === 'string' && UUID.test(found.couple_id) ? found : null;
  if (!member) return { userId: user.id, member: null, pro: false };
  const [couple] = await serviceSelect<{ ai_until: unknown }>(`everus_couples?select=ai_until&id=eq.${member.couple_id}`);
  return { userId: user.id, member, pro: !!couple && aiPlanActive(couple.ai_until, new Date()) };
}

type FreeTake = { allowed?: unknown; reused?: unknown; used?: unknown; limit?: unknown };

function freeQuota(take: FreeTake | null, limit: number): Extract<CompanionQuota, { plan: 'free' }> {
  return { plan: 'free', used: typeof take?.used === 'number' ? take.used : 0, limit: typeof take?.limit === 'number' ? take.limit : limit };
}

/** Both members' consent rows say yes (the rows the app writes, as synced to the server). */
async function bothConsented(coupleId: string): Promise<boolean> {
  const members = await serviceSelect<{ member_id: unknown }>(`everus_members?select=member_id&couple_id=eq.${coupleId}`);
  const ids = members.map((member) => member.member_id).filter((id): id is string => typeof id === 'string');
  if (ids.length !== 2) return false;
  const wanted = ids.map(consentRowId);
  const list = encodeURIComponent(`(${wanted.map((id) => `"${id}"`).join(',')})`);
  const rows = await serviceSelect<{ id: unknown; data: unknown }>(`everus_records?select=id,data&couple_id=eq.${coupleId}&tbl=eq.answers&deleted=is.false&id=in.${list}`);
  return wanted.every((id) =>
    rows.some((row) => {
      const data = row.data as { value?: unknown } | null;
      return row.id === id && data?.value === 'yes';
    }),
  );
}

type Take = { allowed?: unknown; used?: unknown; limit?: unknown };

export async function POST(request: Request): Promise<Response> {
  const apiKey = geminiKey();
  if (!apiKey || !supabaseAdminConfigured()) return fail('not_configured');

  const token = bearerToken(request);
  if (!token) return fail('not_signed_in');

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > CAPS.body) return fail('bad_request', { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return fail('bad_request');
  }
  if (typeof body === 'object' && body !== null && (body as { mode?: unknown }).mode === 'usage') return usageAnswer(token);
  const checked = validateCompanionRequest(body);
  if (!checked.ok) return fail(checked.error);
  const companionRequest = checked.request;

  let caller: Caller | null;
  try {
    caller = await callerOf(token);
  } catch {
    return fail('unavailable');
  }
  if (!caller) return fail('not_signed_in');

  if (!caller.pro) {
    // Without Pro only the free chat is open, and only from an app that names its chat (older apps: as before).
    if (companionRequest.mode !== 'chat' || !companionRequest.conversationId) return fail(caller.member ? 'no_plan' : 'not_linked');
    return freeChat(caller.userId, companionRequest, apiKey);
  }
  const member = caller.member as Member;

  let usage: CompanionUsage;
  try {
    if (companionRequest.mode === 'checkin_summary' && !(await bothConsented(member.couple_id))) return fail('consent_required');
    // Counted before Gemini is asked, so a couple over its fair use never costs a call. A failed answer still counts
    // (the database has no give-back; at 100 a day that's fair use, not a paywall).
    const take = await serviceRpc<Take>('everus_ai_take', { p_couple: member.couple_id, p_limit: dailyLimit() });
    usage = { used: typeof take?.used === 'number' ? take.used : 0, limit: typeof take?.limit === 'number' ? take.limit : dailyLimit() };
    if (take?.allowed !== true) return fail('limit', { usage, quota: PRO });
  } catch {
    // Supabase down or refusing: nothing the person can fix but wait.
    return fail('unavailable');
  }

  const prompt = buildCompanionPrompt(companionRequest);
  const answer = await callGemini(apiKey, prompt.body, prompt.models);
  if (answer.status !== 200) {
    const failure = geminiFailure(answer);
    return fail(failure.code, { usage, quota: PRO, status: failure.status });
  }
  const result = parseCompanionReply(companionRequest, replyText(answer.data));
  if (!result) {
    console.error(JSON.stringify({ event: 'companion_bad_reply', mode: companionRequest.mode, model: answer.model ?? null }));
    return fail('bad_reply', { usage, quota: PRO });
  }
  return Response.json({ mode: companionRequest.mode, result, usage, quota: PRO });
}

const PRO: CompanionQuota = { plan: 'pro' };

/** `{ mode: 'usage' }`: what this person has, counting nothing (the chat reads it when it opens). */
async function usageAnswer(token: string): Promise<Response> {
  try {
    const caller = await callerOf(token);
    if (!caller) return fail('not_signed_in');
    if (caller.pro) return Response.json({ quota: PRO });
    const take = await serviceRpc<FreeTake>('everus_ai_free_usage', { p_user: caller.userId, p_limit: freeLimit() });
    return Response.json({ quota: freeQuota(take, freeLimit()) });
  } catch {
    return fail('unavailable');
  }
}

/** One Free chat message: reserved, asked, then counted for good (or given back when Gemini couldn't answer). */
async function freeChat(userId: string, request: Extract<Parameters<typeof buildCompanionPrompt>[0], { mode: 'chat' }>, apiKey: string): Promise<Response> {
  const limit = freeLimit();
  const unit = freeMessageUnit(request.conversationId ?? '', request.messages);
  let quota: Extract<CompanionQuota, { plan: 'free' }>;
  let reserved: boolean;
  try {
    const take = await serviceRpc<FreeTake>('everus_ai_free_begin', { p_user: userId, p_unit: unit, p_limit: limit });
    quota = freeQuota(take, limit);
    if (take?.allowed !== true) return fail('free_limit', { quota });
    reserved = take.reused !== true;
  } catch {
    return fail('unavailable');
  }
  const usage: CompanionUsage = { used: quota.used, limit: quota.limit };
  // Gives the reservation back (best effort: a reservation nobody completes stops counting after 5 minutes anyway).
  const giveBack = async () => {
    if (!reserved) return quota;
    await serviceRpc('everus_ai_free_release', { p_user: userId, p_unit: unit }).catch(() => null);
    return { ...quota, used: Math.max(0, quota.used - 1) };
  };

  const prompt = buildCompanionPrompt(request);
  const answer = await callGemini(apiKey, prompt.body, prompt.models);
  if (answer.status !== 200) {
    const failure = geminiFailure(answer);
    return fail(failure.code, { usage, quota: await giveBack(), status: failure.status });
  }
  const result = parseCompanionReply(request, replyText(answer.data));
  if (!result) {
    console.error(JSON.stringify({ event: 'companion_bad_reply', mode: 'chat', plan: 'free', model: answer.model ?? null }));
    return fail('bad_reply', { usage, quota: await giveBack() });
  }
  try {
    await serviceRpc('everus_ai_free_complete', { p_user: userId, p_unit: unit });
  } catch {
    // The answer exists: deliver it. The reservation still counts for 5 minutes; past that this one goes uncounted.
    console.error(JSON.stringify({ event: 'companion_free_complete_failed' }));
  }
  return Response.json({ mode: 'chat', result, usage, quota });
}
