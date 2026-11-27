import { Linking } from 'react-native';
import Purchases, {
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  STORE_REPLACEMENT_MODE,
  type CustomerInfo as SdkCustomerInfo,
  type PurchasesEntitlementInfo,
  type PurchasesOffering as SdkOffering,
  type PurchasesStoreProduct,
} from 'react-native-purchases';

import { kvGetJson, kvSetJson } from '@/lib/kv';

import { pickProEntitlement } from '../lib/entitlement';
import { playReplacement } from '../lib/plan-change';
import { productPlan } from '../lib/products';
import { withoutExpired } from '../lib/status';
import { NO_CUSTOMER, PurchaseCancelledError, PurchasePendingError, type ActiveEntitlement, type CustomerInfo, type Offering, type PlanPackage, type SubscriptionStore } from '../lib/types';
import { ENTITLEMENTS, REVENUECAT_API_KEY, STORE_SUBSCRIPTIONS_URL } from './keys';
import type { PurchasesService } from './service';

/**
 * `PurchasesService` on RevenueCat (`react-native-purchases`). SDK objects become the app's types here; every screen
 * is EverUs' own, RevenueCat only runs the transactions and reports the entitlements.
 */

const CACHE_KEY = 'subscription:customer:v1';
/** The entitlement can lag RevenueCat's receipt check by a moment after a purchase (CarMind's waits). */
const RECHECK_MS = [1500, 3000];
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

let configured = false;

function configure(): void {
  if (configured || !REVENUECAT_API_KEY) return;
  // Called while screens mount: a throw here would take the app down, so a failure leaves the calls to reject.
  try {
    if (__DEV__) void Purchases.setLogLevel(LOG_LEVEL.WARN);
    Purchases.configure({ apiKey: REVENUECAT_API_KEY });
    configured = true;
  } catch (error) {
    if (__DEV__) console.warn('[purchases] configure failed', error);
  }
}

const STORES: Partial<Record<PurchasesEntitlementInfo['store'], SubscriptionStore>> = {
  APP_STORE: 'app_store',
  MAC_APP_STORE: 'app_store',
  PLAY_STORE: 'play_store',
  PROMOTIONAL: 'promotional',
  TEST_STORE: 'test_store',
};

function toEntitlement(tier: 'plus' | 'ai', entitlement: PurchasesEntitlementInfo | undefined): ActiveEntitlement | null {
  if (!entitlement?.isActive) return null;
  return {
    tier,
    productId: entitlement.productIdentifier,
    period: productPlan(entitlement.productIdentifier)?.period ?? null,
    expiresAt: entitlement.expirationDate,
    willRenew: entitlement.willRenew,
    trial: entitlement.periodType === 'TRIAL',
    billingIssue: entitlement.billingIssueDetectedAt !== null,
    store: STORES[entitlement.store] ?? 'other',
  };
}

async function toCustomer(info: SdkCustomerInfo): Promise<CustomerInfo> {
  const appUserId = await Purchases.getAppUserID().catch(() => null);
  const pro = pickProEntitlement(info.entitlements.active, ENTITLEMENTS.pro);
  const customer: CustomerInfo = {
    appUserId,
    // One entitlement, both internal plan flags: EverUs Pro covers the Plus features and Ask Evy.
    plus: toEntitlement('plus', pro),
    ai: toEntitlement('ai', pro),
    managementURL: info.managementURL,
  };
  kvSetJson(CACHE_KEY, customer);
  return customer;
}

function readCache(): CustomerInfo | null {
  const cached = kvGetJson<CustomerInfo | null>(CACHE_KEY, null);
  if (!cached || typeof cached !== 'object' || !('plus' in cached)) return null;
  return withoutExpired({ ...NO_CUSTOMER, ...cached });
}

/** A free introductory offer, in days. Paid intro prices aren't trials. */
function trialDays(product: PurchasesStoreProduct): number | null {
  const intro = product.introPrice;
  if (!intro || intro.price > 0) return null;
  const units = intro.periodNumberOfUnits * Math.max(intro.cycles, 1);
  const perUnit: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
  const days = units * (perUnit[intro.periodUnit] ?? 0);
  return days > 0 ? days : null;
}

/** The SDK's own packages from the last load, so a purchase hands it back exactly what it gave. */
const sdkOfferings = new Map<string, SdkOffering>();

function toOffering(offering: SdkOffering): Offering {
  const packages: PlanPackage[] = [];
  for (const pkg of offering.availablePackages) {
    const plan = productPlan(pkg.product.identifier);
    if (!plan) continue;
    packages.push({
      id: pkg.identifier,
      offeringId: offering.identifier,
      productId: pkg.product.identifier,
      tier: plan.tier,
      period: plan.period,
      priceString: pkg.product.priceString,
      price: pkg.product.price,
      pricePerMonthString: pkg.product.pricePerMonthString ?? null,
      trialDays: trialDays(pkg.product),
    });
  }
  return { id: offering.identifier, packages };
}

function toAppError(error: unknown): unknown {
  const code = typeof error === 'object' && error !== null && 'code' in error ? (error as { code: unknown }).code : undefined;
  if (code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return new PurchaseCancelledError();
  if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return new PurchasePendingError();
  return error;
}

async function getCustomerInfo(): Promise<CustomerInfo> {
  configure();
  return toCustomer(await Purchases.getCustomerInfo());
}

export const revenueCatPurchases: PurchasesService = {
  mode: 'revenuecat',
  configure,
  getCachedCustomerInfo: readCache,
  getCustomerInfo,

  async refreshCustomerInfo() {
    configure();
    await Purchases.invalidateCustomerInfoCache();
    return getCustomerInfo();
  },

  async getOffering() {
    configure();
    const offerings = await Purchases.getOfferings();
    const current = offerings.current;
    if (!current) return null;
    sdkOfferings.set(current.identifier, current);
    return toOffering(current);
  },

  async purchase(pkg, { replacing } = {}) {
    configure();
    const sdkPackage = sdkOfferings.get(pkg.offeringId)?.availablePackages.find((candidate) => candidate.identifier === pkg.id);
    if (!sdkPackage) throw new Error(`Package ${pkg.id} isn't in a loaded offering`);
    // Google Play needs the plan being replaced, or the new one runs beside it; the App Store switches plans within the
    // subscription group by itself.
    const replacement = playReplacement(pkg, replacing ?? null);
    try {
      let { customerInfo } = await Purchases.purchasePackage(
        sdkPackage,
        null,
        replacement
          ? { oldProductIdentifier: replacement.oldProductIdentifier, replacementMode: replacement.mode === 'DEFERRED' ? STORE_REPLACEMENT_MODE.DEFERRED : STORE_REPLACEMENT_MODE.WITH_TIME_PRORATION }
          : null,
      );
      for (const ms of RECHECK_MS) {
        if (pickProEntitlement(customerInfo.entitlements.active, ENTITLEMENTS.pro)) break;
        await wait(ms);
        try {
          await Purchases.invalidateCustomerInfoCache();
          customerInfo = await Purchases.getCustomerInfo();
        } catch {
          // Offline for a moment: the update listener brings the plan when it arrives.
        }
      }
      return await toCustomer(customerInfo);
    } catch (error) {
      throw toAppError(error);
    }
  },

  async restore() {
    configure();
    try {
      return await toCustomer(await Purchases.restorePurchases());
    } catch (error) {
      throw toAppError(error);
    }
  },

  async logIn(appUserId) {
    configure();
    // A purchase made before the identity existed moves to it (RevenueCat's alias on log in).
    const { customerInfo } = await Purchases.logIn(appUserId);
    return toCustomer(customerInfo);
  },

  async setAnalyticsId(id) {
    configure();
    if (!configured) return;
    await Purchases.setAttributes({ $posthogUserId: id });
  },

  async manage(info) {
    configure();
    // As Ulamin: Apple's own subscription sheet inside the app, else the store's page (RevenueCat's link opens this
    // subscription on Google Play).
    const store = info?.ai?.store ?? info?.plus?.store;
    if (process.env.EXPO_OS === 'ios' && store === 'app_store') {
      try {
        await Purchases.showManageSubscriptions();
        return;
      } catch {
        // Falls through to the store's page.
      }
    }
    await Linking.openURL(info?.managementURL ?? (process.env.EXPO_OS === 'android' ? STORE_SUBSCRIPTIONS_URL.android : STORE_SUBSCRIPTIONS_URL.ios));
  },

  addListener(listener) {
    configure();
    const onUpdate = (info: SdkCustomerInfo) => {
      void toCustomer(info).then(listener);
    };
    Purchases.addCustomerInfoUpdateListener(onUpdate);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(onUpdate);
    };
  },
};
