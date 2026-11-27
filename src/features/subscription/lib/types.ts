import type { Tier } from './features';
import type { Period } from './products';

/**
 * The subscription types the app reads, trimmed from RevenueCat's SDK. The RevenueCat adapter maps SDK objects to
 * these at the boundary (and the mock store builds them directly), so nothing else depends on the SDK.
 */

/** Where a subscription was bought, which decides where it is managed. `mock` is the development stand-in. */
export type SubscriptionStore = 'app_store' | 'play_store' | 'promotional' | 'test_store' | 'mock' | 'other';

export type ActiveEntitlement = {
  tier: Tier;
  productId: string;
  /** Null when the product isn't one of EverUs' four (a promotional grant, a retired product). */
  period: Period | null;
  /** ISO; null when it never expires (granted for life). */
  expiresAt: string | null;
  /** False once cancelled: the plan stays until `expiresAt`, then ends. */
  willRenew: boolean;
  trial: boolean;
  /** The store couldn't charge the renewal and is retrying (a grace period may keep the plan on). */
  billingIssue: boolean;
  store: SubscriptionStore;
};

export type CustomerInfo = {
  /** RevenueCat's app user id (the Supabase user id once logged in); null in the mock store. */
  appUserId: string | null;
  plus: ActiveEntitlement | null;
  ai: ActiveEntitlement | null;
  /** The store's page for this subscription, when RevenueCat knows it. */
  managementURL: string | null;
};

export const NO_CUSTOMER: CustomerInfo = { appUserId: null, plus: null, ai: null, managementURL: null };

export type PlanPackage = {
  /** The package's id in its offering (RevenueCat's), used to buy it. */
  id: string;
  offeringId: string;
  productId: string;
  tier: Tier;
  period: Period;
  /** The store's own localized price; shown as is, never formatted by the app. */
  priceString: string;
  /** For the saving line only (yearly vs twelve months); never shown. */
  price: number;
  /** The store's localized price per month, for a yearly plan's "… a month". */
  pricePerMonthString: string | null;
  /** A free trial's length in days, when the store offers one. */
  trialDays: number | null;
};

export type Offering = { id: string; packages: PlanPackage[] };

/** The person backed out of the store's sheet: not an error worth a message. */
export class PurchaseCancelledError extends Error {
  constructor() {
    super('Purchase cancelled');
    this.name = 'PurchaseCancelledError';
  }
}

/** The store is waiting on approval (Ask to Buy, a slow payment method); the plan starts once it clears. */
export class PurchasePendingError extends Error {
  constructor() {
    super('Purchase pending');
    this.name = 'PurchasePendingError';
  }
}

/** Which purchases backend this build uses. `unavailable`: a release build with no RevenueCat key (nothing to sell). */
export type PurchasesMode = 'revenuecat' | 'mock' | 'unavailable';
