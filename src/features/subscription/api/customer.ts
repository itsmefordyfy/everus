import { AppState } from 'react-native';

import { readCoupleState } from '@/features/couple';
import { isCoupleRouteError, sharePlan } from '@/features/notify';
import { kvGet, kvSet } from '@/lib/kv';
import { currentUserId, ensureIdentity } from '@/lib/supabase';

import { entitlementKey, shouldSharePlan } from '../lib/status';
import { PurchasePendingError, type ActiveEntitlement, type CustomerInfo, type PlanPackage } from '../lib/types';
import { purchases } from './purchases';

/**
 * This phone's own subscription as one small store the hooks read (`useSyncExternalStore`), plus the steps around
 * it: naming the customer with the Supabase user id, and telling the server when the plan changed so it reaches
 * the partner ("one purchase covers both").
 */

export type CustomerSnapshot = {
  info: CustomerInfo | null;
  /** The store answered at least once (or a saved copy was read): until then gates stay open. */
  known: boolean;
};

const cached = safely(() => purchases.getCachedCustomerInfo());
let snapshot: CustomerSnapshot = { info: cached, known: cached !== null || purchases.mode === 'unavailable' };
const listeners = new Set<() => void>();

function safely<T>(read: () => T): T | null {
  try {
    return read();
  } catch {
    return null;
  }
}

export function customerSnapshot(): CustomerSnapshot {
  return snapshot;
}

export function subscribeCustomer(listener: () => void): () => void {
  listeners.add(listener);
  startSubscriptions();
  return () => {
    listeners.delete(listener);
  };
}

function setCustomer(info: CustomerInfo | null, known = true): void {
  const next = { info: info ?? snapshot.info, known: known || snapshot.known };
  if (JSON.stringify(next) === JSON.stringify(snapshot)) return;
  const before = entitlementKey(snapshot.info);
  snapshot = next;
  for (const listener of listeners) listener();
  if (entitlementKey(next.info) !== before) void shareWithPartner();
}

/** Asks the store again; on failure the plan stays what was known (and becomes known, so nothing waits forever). */
export async function refreshCustomer(options: { force?: boolean } = {}): Promise<CustomerInfo | null> {
  try {
    const info = options.force ? await purchases.refreshCustomerInfo() : await purchases.getCustomerInfo();
    setCustomer(info);
    return info;
  } catch {
    setCustomer(null, true);
    return null;
  }
}

let loggedInAs: string | null = null;

/**
 * Logs RevenueCat in as this phone's Supabase user id once the identity exists (never makes one), so the couple
 * route can confirm the entitlement for the payer. Safe to call often.
 */
export async function identifyPurchaser(options: { create?: boolean } = {}): Promise<void> {
  if (purchases.mode !== 'revenuecat') return;
  try {
    const userId = options.create ? await ensureIdentity() : await currentUserId();
    if (!userId || userId === loggedInAs) return;
    const info = await purchases.logIn(userId);
    loggedInAs = userId;
    setCustomer(info);
  } catch {
    // Offline, or no Supabase in this build: the purchase stays with RevenueCat's anonymous id and moves on log in later.
  }
}

const SHARED_KEY = 'subscription:shared';

/**
 * Tells the server this phone's entitlements changed, so the couple's plan (and the partner's phone) follows: a new
 * plan, a renewal, or the payer's plan ending. Only for a linked phone on the real store (the server asks
 * RevenueCat, which knows nothing of the mock). Each change is sent once per couple; `force` sends anyway (after a
 * purchase or a restore). Never throws.
 */
let sharing: Promise<void> | null = null;

export function shareWithPartner(options: { force?: boolean } = {}): Promise<void> {
  if (purchases.mode !== 'revenuecat') return Promise.resolve();
  // One at a time; a forced share after a purchase waits for the one under way, then sends its own.
  const run = (): Promise<void> => (sharing = shareOnce(options).finally(() => (sharing = null)));
  return sharing ? (options.force ? sharing.then(run) : sharing) : run();
}

async function shareOnce(options: { force?: boolean }): Promise<void> {
  const couple = readCoupleState();
  if (couple?.status !== 'linked' || !couple.coupleId) return;
  const ownKey = entitlementKey(snapshot.info);
  const key = `${couple.coupleId}|${ownKey}`;
  if (!shouldSharePlan({ lastShared: kvGet(SHARED_KEY), coupleId: couple.coupleId, ownKey, force: options.force })) return;
  try {
    await identifyPurchaser();
    await sharePlan();
    kvSet(SHARED_KEY, key);
  } catch (error) {
    // `not_linked`: nothing to share with. Anything else, `not_configured` included (the server may simply not have
    // its RevenueCat settings yet), is tried again on the next change, launch or return to the app: remembering it as
    // done left the partner, and Ask Evy's server check, without the plan for good.
    if (isCoupleRouteError(error, 'not_linked')) kvSet(SHARED_KEY, key);
    else if (__DEV__) console.warn('[subscription] share_plan failed', error instanceof Error ? error.message : error);
  }
}

let started = false;

/** Configures the store once and keeps the plan current (store updates, coming back to the app). Idempotent. */
export function startSubscriptions(): void {
  if (started) return;
  started = true;
  purchases.configure();
  purchases.addListener((info) => setCustomer(info));
  void identifyPurchaser()
    .then(() => refreshCustomer())
    .then(() => shareWithPartner());
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') return;
    void identifyPurchaser()
      .then(() => refreshCustomer())
      .then(() => shareWithPartner());
  });
}

export type PurchaseOutcome = 'purchased' | 'cancelled' | 'pending';

/** Buys a plan; the identity is made first when it can be, so the server can confirm it for the couple. */
export async function purchasePlan(pkg: PlanPackage, options: { replacing?: ActiveEntitlement | null } = {}): Promise<{ outcome: PurchaseOutcome; info: CustomerInfo | null }> {
  await identifyPurchaser({ create: true });
  try {
    const info = await purchases.purchase(pkg, options);
    setCustomer(info);
    await shareWithPartner({ force: true });
    return { outcome: 'purchased', info };
  } catch (error) {
    if (error instanceof PurchasePendingError) return { outcome: 'pending', info: null };
    if (error instanceof Error && error.name === 'PurchaseCancelledError') return { outcome: 'cancelled', info: null };
    throw error;
  }
}

export async function restorePlan(): Promise<CustomerInfo> {
  await identifyPurchaser({ create: true });
  const info = await purchases.restore();
  setCustomer(info);
  await shareWithPartner({ force: true });
  return info;
}

export function manageSubscription(): Promise<void> {
  return purchases.manage(snapshot.info);
}

export const purchasesMode = purchases.mode;

/**
 * Hands RevenueCat the analytics id (or clears it with null) so its server-side PostHog events land on the same person.
 * Never throws and never waits on a purchase: a failure just leaves the attribute as it was.
 */
export async function setPurchasesAnalyticsId(id: string | null): Promise<void> {
  try {
    await purchases.setAnalyticsId?.(id);
  } catch {
    // Analytics only: nothing to show or retry.
  }
}
