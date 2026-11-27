import { deleteEverything, readCoupleState, refreshCoupleState, unlink } from '@/features/couple';
import { kvGet, kvSet } from '@/lib/kv';

import { pushWindowMs, type PartnerEvent } from '../lib/events';
import { mayPush } from '../lib/throttle';
import { callCoupleRoute, CoupleRouteError, isCoupleRouteError, type CoupleRouteDeps } from './couple-route';

/**
 * The app's calls to the couple route: partner pushes, plan sharing, unlink and delete everything with the
 * server's clean-up (files in the bucket, the anonymous identity).
 */

export type NotifyResult = 'sent' | 'not_sent' | 'throttled' | 'skipped' | 'failed';

const lastKey = (event: PartnerEvent) => `notify:last:${event}`;

/**
 * Tells the partner something happened (answered today's question, a new note, a pulse, a new memory, a new
 * plan): a short push with no content, opening `url` (a path inside the app) when tapped. Call it after the
 * write succeeded, and only when the partner can see the thing now (a note scheduled for later pushes nothing
 * at send time). One per event type from this phone (a heart: one every ten minutes) (and the server checks again); only for a linked
 * phone. Never throws: a push is a courtesy, never a reason for the action itself to fail.
 */
export async function notifyPartner(event: PartnerEvent, options: { url?: string } = {}, deps: Partial<CoupleRouteDeps> & { now?: () => number } = {}): Promise<NotifyResult> {
  if (readCoupleState()?.status !== 'linked') return 'skipped';
  const now = deps.now?.() ?? Date.now();
  const last = Number(kvGet(lastKey(event)));
  if (!mayPush(Number.isFinite(last) && last > 0 ? last : null, now, pushWindowMs(event))) return 'throttled';
  try {
    const answer = await callCoupleRoute('notify', { event, ...(options.url ? { url: options.url } : {}) }, deps);
    if (answer.throttled === true) {
      kvSet(lastKey(event), String(now));
      return 'throttled';
    }
    // The hour counts from any delivered answer: "not sent" means the partner can't or doesn't want it now.
    kvSet(lastKey(event), String(now));
    return answer.sent === true ? 'sent' : 'not_sent';
  } catch (error) {
    if (__DEV__ && !isCoupleRouteError(error, 'not_configured')) console.warn('[notify] partner push failed', error instanceof Error ? error.message : error);
    return 'failed';
  }
}

export type SharedPlan = { plusUntil: string | null; aiUntil: string | null; payer: 'me' | 'partner' | null };

const isoOrNull = (value: unknown) => (typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null);

/**
 * Asks the server to confirm this phone's RevenueCat entitlements (`plus` / `ai`) and write them on the couple,
 * so the partner's phone gets the plan too; then reads the couple's state again. Call after a purchase or a
 * restore, and when the entitlement changes. Throws a CoupleRouteError: `not_linked` (solo: the phone's own
 * entitlement is all there is), `not_configured` (no server or RevenueCat key), `unavailable` (RevenueCat
 * didn't answer: nothing was changed, try later), `network`.
 */
export async function sharePlan(deps: Partial<CoupleRouteDeps> = {}): Promise<SharedPlan> {
  const answer = await callCoupleRoute('share_plan', {}, deps);
  const payer: SharedPlan['payer'] = answer.payer === 'me' || answer.payer === 'partner' ? answer.payer : null;
  const plan = { plusUntil: isoOrNull(answer.plusUntil), aiUntil: isoOrNull(answer.aiUntil), payer };
  await refreshCoupleState().catch(() => null);
  return plan;
}

/** `complete` false: the server route isn't available, so the couple's rows were deleted but its files and the identity stayed. */
export type ServerCleanup = { complete: boolean };

/**
 * Whether to fall back to the couple feature's own call: the route isn't there (`complete` false), or this
 * phone has no identity to send (nothing of it is on the server, so the local part is all there is).
 */
const fallback = (error: unknown): ServerCleanup | null => {
  if (isCoupleRouteError(error, 'not_configured')) return { complete: false };
  if (isCoupleRouteError(error, 'not_signed_in')) return { complete: true };
  return null;
};

/**
 * Unlink with the server's clean-up: the couple ends for both (rows and, through the route, every photo,
 * video and voice note in the bucket); this phone keeps its archive (the couple feature's `unlink`). Without
 * the route it falls back to the couple feature's own unlink (files stay in the bucket, unreadable).
 * Offline it throws (`network`) and nothing changes.
 */
export async function unlinkOnServer(deps: Partial<CoupleRouteDeps> = {}): Promise<ServerCleanup> {
  try {
    await callCoupleRoute('unlink', {}, deps);
  } catch (error) {
    const result = fallback(error);
    if (!result) throw error;
    await unlink();
    return result;
  }
  // The server part is done: only this phone's side is left (archive kept, nothing left to push).
  await unlink({ currentUserId: async () => null });
  return { complete: true };
}

/**
 * Delete everything on the server: the couple's rows and files, this phone's codes, then the anonymous
 * identity itself; then this phone forgets the couple and the identity (its own rows stay; the screen that
 * calls this decides about them, as with the couple feature's `deleteEverything`). Without the route it falls
 * back to that function (rows deleted; files and identity stay). Safe to retry.
 */
export async function deleteEverythingOnServer(deps: Partial<CoupleRouteDeps> = {}): Promise<ServerCleanup> {
  try {
    await callCoupleRoute('delete_everything', {}, deps);
  } catch (error) {
    const result = fallback(error);
    if (!result) throw error;
    await deleteEverything();
    return result;
  }
  await deleteEverything({ currentUserId: async () => null });
  return { complete: true };
}

export { CoupleRouteError };
