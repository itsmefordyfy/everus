/**
 * Server-only: what RevenueCat says a customer's EverUs entitlements are, used by `api/couple`'s `share_plan`
 * (one purchase covers both partners: the payer's entitlement is confirmed here, never taken from the app).
 *
 *   REVENUECAT_SECRET_KEY     RevenueCat secret API key. A legacy **V1** key needs nothing else; a **V2** key
 *                             needs REVENUECAT_PROJECT_ID and the entitlement id below.
 *   REVENUECAT_PROJECT_ID     optional ("proj…" or the 8 characters in the dashboard address): set, V2 is asked.
 *   REVENUECAT_PRO_ENTITLEMENT_ID
 *                             V2 only: the "entl…" id of the `everus_pro` entitlement (V2 answers with ids, not
 *                             the identifier `everus_pro`).
 *
 * The app user id is the caller's Supabase user id: the app logs in to RevenueCat with it (the subscription
 * task's `Purchases.logIn`), so the server never trusts an id the app sends.
 */

/**
 * The one entitlement EverUs sells (owner's setup, 2026-11-23: `everus_pro`, products `yearly` and `monthly`). It
 * switches on both internal plan flags: the app's Plus features and Ask Evy are all part of EverUs Pro.
 */
export const PRO_ENTITLEMENT = 'everus_pro';

/** Stored for an entitlement with no expiry (lifetime): far ahead, and still a real timestamp the app can parse. */
export const LIFETIME_UNTIL = '9999-12-31T23:59:59.000Z';

/** Each entitlement's expiry (ISO) while active, else null. */
export type Entitlements = { plus: string | null; ai: string | null };

export type EntitlementCheck = { status: 'ok'; entitlements: Entitlements } | { status: 'not_configured' } | { status: 'unknown'; reason: string };

type Fetch = (url: string, init: { headers: Record<string, string>; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

type V1Entitlement = { expires_date?: string | null; grace_period_expires_date?: string | null };
type V2Items = { items?: { entitlement_id?: unknown; expires_at?: unknown }[] };

export function revenueCatProjectId(value: string | undefined): string | null {
  const id = value?.trim();
  if (!id) return null;
  return id.startsWith('proj') ? id : `proj${id}`;
}

const later = (a: string | null, b: string | null): string | null => {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(a) >= Date.parse(b) ? a : b;
};

/** A V1 entitlement's end while it's active now (an expiry or a billing grace period still ahead), else null. */
export function v1Until(entitlement: V1Entitlement | undefined, now: number): string | null {
  if (!entitlement) return null;
  if (entitlement.expires_date === null || entitlement.expires_date === undefined) return LIFETIME_UNTIL;
  const ends = [entitlement.expires_date, entitlement.grace_period_expires_date ?? null]
    .filter((value): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value)) && Date.parse(value) > now)
    .map((value) => new Date(Date.parse(value)).toISOString());
  return ends.reduce<string | null>(later, null);
}

/** AI includes Plus (spec): an active AI entitlement keeps Plus at least as long. */
export function withAiIncludingPlus(entitlements: Entitlements): Entitlements {
  return { plus: later(entitlements.plus, entitlements.ai), ai: entitlements.ai };
}

/** Asks RevenueCat about `appUserId`. 'unknown' when it couldn't answer properly; nothing is ever guessed. */
export async function fetchEntitlements(appUserId: string, fetchImpl: Fetch = fetch as unknown as Fetch, now: number = Date.now()): Promise<EntitlementCheck> {
  const secretKey = process.env.REVENUECAT_SECRET_KEY;
  if (!secretKey) return { status: 'not_configured' };
  const projectId = revenueCatProjectId(process.env.REVENUECAT_PROJECT_ID);
  const headers = { authorization: `Bearer ${secretKey}`, accept: 'application/json' };
  try {
    if (projectId) {
      const proId = process.env.REVENUECAT_PRO_ENTITLEMENT_ID;
      if (!proId) return { status: 'not_configured' };
      const response = await fetchImpl(`https://api.revenuecat.com/v2/projects/${encodeURIComponent(projectId)}/customers/${encodeURIComponent(appUserId)}/active_entitlements`, {
        headers,
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) {
        // A customer RevenueCat has never seen has nothing; any other error says nothing.
        if (response.status === 404 && ((await response.json().catch(() => null)) as { type?: unknown } | null)?.type === 'resource_missing') {
          return { status: 'ok', entitlements: { plus: null, ai: null } };
        }
        return { status: 'unknown', reason: `v2_status_${response.status}` };
      }
      const data = (await response.json()) as V2Items | null;
      if (!data || !Array.isArray(data.items)) return { status: 'unknown', reason: 'v2_no_items' };
      const until = (id: string) =>
        data.items!.filter((item) => item.entitlement_id === id).reduce<string | null>((best, item) => {
          if (item.expires_at === null || item.expires_at === undefined) return LIFETIME_UNTIL;
          if (typeof item.expires_at !== 'number' || item.expires_at <= now) return best;
          return later(best, new Date(item.expires_at).toISOString());
        }, null);
      return { status: 'ok', entitlements: withAiIncludingPlus({ plus: until(proId), ai: until(proId) }) };
    }
    const response = await fetchImpl(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`, { headers, signal: AbortSignal.timeout(6000) });
    if (!response.ok) return { status: 'unknown', reason: `status_${response.status}` };
    const data = (await response.json()) as { subscriber?: { entitlements?: Record<string, V1Entitlement> } } | null;
    if (!data?.subscriber) return { status: 'unknown', reason: 'no_subscriber' };
    const entitlements = data.subscriber.entitlements ?? {};
    return { status: 'ok', entitlements: (() => {
      const pro = v1Until(entitlements[PRO_ENTITLEMENT], now);
      return withAiIncludingPlus({ plus: pro, ai: pro });
    })() };
  } catch {
    return { status: 'unknown', reason: 'unreachable' };
  }
}
