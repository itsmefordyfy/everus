import type { Period } from './products';
import type { ActiveEntitlement, PlanPackage, SubscriptionStore } from './types';

/**
 * Plan changes and where a subscription is managed, as Ulamin's Pro screen (owner's request, 2026-11-24: "copy exactly
 * what is in Ulamin"), on EverUs' two plans. Pure.
 */

const PERIOD_MONTHS: Record<Period, number> = { monthly: 1, yearly: 12 };

/** True when `to` runs longer than `from` (monthly to yearly); from an unknown plan, any plan counts as longer. */
export function isLongerPlan(from: Period | null, to: Period): boolean {
  return from === null || PERIOD_MONTHS[to] > PERIOD_MONTHS[from];
}

/** The store this app version sells through. */
export function deviceStore(os: string | undefined = process.env.EXPO_OS): SubscriptionStore | null {
  return os === 'ios' ? 'app_store' : os === 'android' ? 'play_store' : null;
}

/**
 * Whether the subscription can be changed or cancelled from this phone: bought in this platform's store (or a
 * development test store). One bought on the other platform's store is managed there, and Pro granted as a promotion
 * has nothing to change.
 */
export function isManagedHere(entitlement: ActiveEntitlement, os: string | undefined = process.env.EXPO_OS): boolean {
  if (!entitlement.expiresAt) return false;
  return entitlement.store === 'test_store' || entitlement.store === 'mock' || entitlement.store === deviceStore(os);
}

/** Whether a package is the plan the person is on. */
export function isCurrentPlan(pkg: PlanPackage, entitlement: ActiveEntitlement | null): boolean {
  return !!entitlement && entitlement.period !== null && entitlement.period === pkg.period;
}

/**
 * Google Play's replacement for a plan change, so the new plan replaces the old one instead of running beside it (two
 * subscriptions, two charges). A longer plan starts now and credits the time left on the old one; a shorter one starts
 * at the next renewal, as the App Store does. Null where nothing is replaced: on the App Store (StoreKit switches plans
 * within the subscription group by itself), on the free plan, or when the current plan wasn't bought on Google Play.
 */
export function playReplacement(
  target: PlanPackage,
  current: ActiveEntitlement | null,
  os: string | undefined = process.env.EXPO_OS,
): { oldProductIdentifier: string; mode: 'WITH_TIME_PRORATION' | 'DEFERRED' } | null {
  if (os !== 'android' || !current || current.store !== 'play_store' || isCurrentPlan(target, current)) return null;
  return { oldProductIdentifier: current.productId, mode: isLongerPlan(current.period, target.period) ? 'WITH_TIME_PRORATION' : 'DEFERRED' };
}

export type PlanChangeTiming = 'now' | 'at_renewal';

/** Whether a plan change already took effect, read from the plan the store returned: the new one now, or the old one until it renews. */
export function planChangeTiming(target: PlanPackage, after: ActiveEntitlement | null): PlanChangeTiming {
  return after && isCurrentPlan(target, after) ? 'now' : 'at_renewal';
}

export type WhereToManage = 'granted' | 'app_store' | 'play_store' | 'elsewhere';

/** Where a subscription this phone can't manage is changed or cancelled instead. */
export function whereToManage(entitlement: ActiveEntitlement): WhereToManage {
  if (!entitlement.expiresAt || entitlement.store === 'promotional') return 'granted';
  if (entitlement.store === 'app_store') return 'app_store';
  if (entitlement.store === 'play_store') return 'play_store';
  return 'elsewhere';
}
