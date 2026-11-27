import { restoreSession } from '@/lib/supabase';

/**
 * The app's side of `POST /api/couple` (src/lib/server/couple.ts). In development the relative path goes to
 * the Expo dev server; a release build needs the deployed EAS Hosting origin in EXPO_PUBLIC_API_ORIGIN (as
 * CarMind and Pawfetti). Every call carries this phone's anonymous session token; the server confirms who
 * that is.
 */

const API_ORIGIN = (process.env.EXPO_PUBLIC_API_ORIGIN ?? '').replace(/\/+$/, '');

/** False in a release built without the server's origin: requests would go nowhere, so they aren't sent. */
export const COUPLE_ROUTE_CONFIGURED = __DEV__ || API_ORIGIN.startsWith('https://');
export const COUPLE_ENDPOINT = `${API_ORIGIN}/api/couple`;

export type CoupleRouteErrorCode = 'not_configured' | 'not_signed_in' | 'not_linked' | 'not_member' | 'bad_request' | 'unavailable' | 'network';

export class CoupleRouteError extends Error {
  constructor(readonly code: CoupleRouteErrorCode) {
    super(code);
    this.name = 'CoupleRouteError';
  }
}

const CODES: readonly CoupleRouteErrorCode[] = ['not_configured', 'not_signed_in', 'not_linked', 'not_member', 'bad_request', 'unavailable'];

export type CoupleRouteAction = 'notify' | 'share_plan' | 'unlink' | 'delete_everything';

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export type CoupleRouteDeps = {
  fetch: FetchLike;
  accessToken: () => Promise<string | null>;
  configured: boolean;
  endpoint: string;
};

const defaults = (): CoupleRouteDeps => ({
  fetch: fetch as unknown as FetchLike,
  accessToken: async () => (await restoreSession().catch(() => null))?.access_token ?? null,
  configured: COUPLE_ROUTE_CONFIGURED,
  endpoint: COUPLE_ENDPOINT,
});

/** Calls one action; its JSON answer, or a CoupleRouteError (`network` when the server can't be reached). */
export async function callCoupleRoute(action: CoupleRouteAction, payload: Record<string, unknown> = {}, deps: Partial<CoupleRouteDeps> = {}): Promise<Record<string, unknown>> {
  const resolved = { ...defaults(), ...deps };
  if (!resolved.configured) throw new CoupleRouteError('not_configured');
  const token = await resolved.accessToken();
  if (!token) throw new CoupleRouteError('not_signed_in');
  let response: Awaited<ReturnType<FetchLike>>;
  try {
    response = await resolved.fetch(resolved.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...payload, action }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new CoupleRouteError('network');
  }
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    const code = body?.error;
    // A route that isn't deployed (an older hosted server) answers 404: same as not configured.
    if (response.status === 404) throw new CoupleRouteError('not_configured');
    throw new CoupleRouteError(CODES.includes(code as CoupleRouteErrorCode) ? (code as CoupleRouteErrorCode) : 'unavailable');
  }
  return body ?? {};
}

export function isCoupleRouteError(error: unknown, code?: CoupleRouteErrorCode): error is CoupleRouteError {
  return error instanceof CoupleRouteError && (code === undefined || error.code === code);
}
