import { ensureIdentity, restoreSession } from '@/lib/supabase';

import { parseOutcome, quotaOf } from '../lib/outcome';
import { AI_FREE_MESSAGE_LIMIT, type CompanionErrorCode, type CompanionMode, type CompanionQuota, type CompanionRequest, type CompanionResult, type CompanionUsage } from '../lib/protocol';
import { companionEndpoint, companionServerConfigured } from './endpoint';

/** What one ask comes back as: Evy's result, or a reason the screen can explain. `quota`: what the person has left. */
export type AskOutcome<M extends CompanionMode = CompanionMode> =
  | { ok: true; mode: M; result: CompanionResult<M>; usage: CompanionUsage; quota?: CompanionQuota }
  | { ok: false; error: CompanionErrorCode; usage?: CompanionUsage; quota?: CompanionQuota };

/** Longer than the route's own Gemini budget (30 s), so the server's answer arrives before the app gives up. */
const REQUEST_TIMEOUT_MS = 40_000;

export type AskDeps = {
  /**
   * This phone's Supabase access token, or null when it has no identity yet. `create`: the free chat may make the
   * phone's identity (a solo phone has none until it links), since a Free person's messages are counted under it.
   */
  token?: (create: boolean) => Promise<string | null>;
  fetcher?: typeof fetch;
  endpoint?: string;
  configured?: boolean;
};

async function sessionToken(create: boolean): Promise<string | null> {
  try {
    if (create) await ensureIdentity();
    return (await restoreSession())?.access_token ?? null;
  } catch {
    return null;
  }
}

/**
 * Sends one request to Ask Evy's route. Never throws: a network failure is `offline`, a slow server `timeout`, and
 * anything the route answers is read and checked like any untrusted reply (`parseOutcome`).
 */
export async function askEvy<M extends CompanionMode>(request: Extract<CompanionRequest, { mode: M }>, deps: AskDeps = {}): Promise<AskOutcome<M>> {
  if (!(deps.configured ?? companionServerConfigured())) return { ok: false, error: 'not_configured' };
  const token = await (deps.token ?? sessionToken)(request.mode === 'chat');
  // No identity: the free chat couldn't make one (offline); every other mode needs a linked couple.
  if (!token) return { ok: false, error: request.mode === 'chat' ? 'offline' : 'not_linked' };
  let response: Response;
  try {
    response = await (deps.fetcher ?? fetch)(deps.endpoint ?? companionEndpoint(), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) return { ok: false, error: 'timeout' };
    return { ok: false, error: 'offline' };
  }
  const body: unknown = await response.json().catch(() => null);
  return parseOutcome(request, response.status, body) as AskOutcome<M>;
}

/**
 * What this person has of Ask Evy (`{ mode: 'usage' }`, counts nothing): Pro, or how many free messages are used.
 * Null when it can't be told (offline, an older server); a phone with no identity yet has used none.
 */
export async function askEvyQuota(deps: AskDeps = {}): Promise<CompanionQuota | null> {
  if (!(deps.configured ?? companionServerConfigured())) return null;
  const token = await (deps.token ?? sessionToken)(false);
  // No identity yet: nothing was ever counted for this person.
  if (!token) return { plan: 'free', used: 0, limit: AI_FREE_MESSAGE_LIMIT };
  try {
    const response = await (deps.fetcher ?? fetch)(deps.endpoint ?? companionEndpoint(), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ mode: 'usage' }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return null;
    const body = (await response.json().catch(() => null)) as { quota?: unknown } | null;
    return quotaOf(body?.quota) ?? null;
  } catch {
    return null;
  }
}
