import type { ActiveEntitlement, CustomerInfo, Offering, PlanPackage, PurchasesMode } from '../lib/types';

/**
 * The purchases backend the app talks to: RevenueCat, the development mock, or nothing (a release build with no
 * key). Screens never import the SDK.
 */
export type PurchasesService = {
  mode: PurchasesMode;
  /** Starts the SDK; every other call starts it too, so order never matters. Never throws. */
  configure(): void;
  /** The last customer info saved on this phone, so the first frame already knows the plan. */
  getCachedCustomerInfo(): CustomerInfo | null;
  getCustomerInfo(): Promise<CustomerInfo>;
  /** Skips any cached copy (after a purchase, or the moment a plan should have ended). */
  refreshCustomerInfo(): Promise<CustomerInfo>;
  /** The current offering's EverUs packages; null when none is set up. */
  getOffering(): Promise<Offering | null>;
  /** Rejects with `PurchaseCancelledError` when the sheet is dismissed, `PurchasePendingError` while it waits for approval. */
  purchase(pkg: PlanPackage, options?: { replacing?: ActiveEntitlement | null }): Promise<CustomerInfo>;
  restore(): Promise<CustomerInfo>;
  /** Names this phone's customer with the Supabase user id, so the server can ask RevenueCat about it. */
  logIn(appUserId: string): Promise<CustomerInfo>;
  /**
   * Gives RevenueCat the analytics id as the `$posthogUserId` subscriber attribute (null removes it), so its PostHog
   * integration puts renewals and cancellations on the same person. Optional: the mock and the empty service skip it.
   */
  setAnalyticsId?(id: string | null): Promise<void>;
  /** Opens the store's own subscription settings. */
  manage(info: CustomerInfo | null): Promise<void>;
  /** Changes RevenueCat learns of by itself (a renewal, a refund). Returns an unsubscribe. */
  addListener(listener: (info: CustomerInfo) => void): () => void;
};
