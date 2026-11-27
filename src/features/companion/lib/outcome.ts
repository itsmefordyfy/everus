import { readResult } from './parse';
import { SERVER_ERROR_CODES, type CompanionErrorCode, type CompanionQuota, type CompanionRequest, type CompanionResult, type CompanionUsage } from './protocol';

export type Outcome =
  | { ok: true; mode: CompanionRequest['mode']; result: CompanionResult; usage: CompanionUsage; quota?: CompanionQuota }
  | { ok: false; error: CompanionErrorCode; usage?: CompanionUsage; quota?: CompanionQuota };

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

function usageOf(value: unknown): CompanionUsage | undefined {
  if (!isObject(value) || typeof value.used !== 'number' || typeof value.limit !== 'number') return undefined;
  return { used: value.used, limit: value.limit };
}

/** The route's `quota`, read safely (an older route sends none). */
export function quotaOf(value: unknown): CompanionQuota | undefined {
  if (!isObject(value)) return undefined;
  if (value.plan === 'pro') return { plan: 'pro' };
  if (value.plan !== 'free' || typeof value.used !== 'number' || typeof value.limit !== 'number') return undefined;
  if (!Number.isFinite(value.used) || !Number.isFinite(value.limit) || value.used < 0 || value.limit < 0) return undefined;
  return { plan: 'free', used: Math.floor(value.used), limit: Math.floor(value.limit) };
}

/** The route's answer to `request`, checked again on the phone (the server is trusted no further than its shape). */
export function parseOutcome(request: CompanionRequest, status: number, body: unknown): Outcome {
  if (!isObject(body)) return { ok: false, error: status >= 500 ? 'busy' : 'unknown' };
  if (status !== 200 || typeof body.error === 'string') {
    const code = typeof body.error === 'string' && (SERVER_ERROR_CODES as readonly string[]).includes(body.error) ? (body.error as CompanionErrorCode) : 'unknown';
    const usage = usageOf(body.usage);
    const quota = quotaOf(body.quota);
    return { ok: false, error: code, ...(usage ? { usage } : {}), ...(quota ? { quota } : {}) };
  }
  if (body.mode !== request.mode || !isObject(body.result)) return { ok: false, error: 'bad_reply' };
  const knownIds = request.mode === 'memory_search' ? new Set(request.memories.map((memory) => memory.id)) : undefined;
  const result = readResult(request.mode, body.result, knownIds);
  if (!result) return { ok: false, error: 'bad_reply' };
  const quota = quotaOf(body.quota);
  return { ok: true, mode: request.mode, result, usage: usageOf(body.usage) ?? { used: 0, limit: 0 }, ...(quota ? { quota } : {}) };
}
