import { Alert } from 'react-native';

import { kvGetJson, kvSetJson } from '@/lib/kv';

import { productIdOf, type Period } from '../lib/products';
import { withoutExpired } from '../lib/status';
import { NO_CUSTOMER, PurchaseCancelledError, type ActiveEntitlement, type CustomerInfo, type Offering, type PlanPackage } from '../lib/types';
import type { Tier } from '../lib/features';
import type { PurchasesService } from './service';

/**
 * A stand-in store for development builds with no RevenueCat key (or no native module): purchases succeed on this
 * phone only, nothing is charged, and the paywall labels prices as test prices. Never used in a release build
 * (`purchases.ts`). The plan stays on this phone: the server can't confirm it, so it is never shared with the partner.
 */

const STATE_KEY = 'subscription:mock:v1';
const LATENCY_MS = 600;
const OFFERING_ID = 'mock';

/** The business plan's starting hypothesis (₱149 / ₱999 Plus, ₱249 / ₱1,699 AI), shown only as test prices. */
const PRICES: Record<Tier, Record<Period, number>> = { plus: { monthly: 149, yearly: 999 }, ai: { monthly: 249, yearly: 1699 } };

type MockState = { plus: ActiveEntitlement | null; ai: ActiveEntitlement | null; receipt: { plus: ActiveEntitlement | null; ai: ActiveEntitlement | null } };

const EMPTY: MockState = { plus: null, ai: null, receipt: { plus: null, ai: null } };

const peso = (amount: number) => `₱${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const delay = () => new Promise<void>((resolve) => setTimeout(resolve, LATENCY_MS));

function load(): MockState {
  const state = kvGetJson<MockState>(STATE_KEY, EMPTY);
  return { ...EMPTY, ...state, receipt: { ...EMPTY.receipt, ...state.receipt } };
}

function save(state: MockState): void {
  kvSetJson(STATE_KEY, state);
}

/** A subscription that ran out renews (when it would), else lapses, as the stores do. */
function settle(entitlement: ActiveEntitlement | null, now = new Date()): ActiveEntitlement | null {
  if (!entitlement?.expiresAt) return entitlement;
  let expires = new Date(entitlement.expiresAt);
  if (expires > now) return entitlement;
  if (!entitlement.willRenew) return null;
  while (expires <= now) expires = addPeriod(expires, entitlement.period ?? 'monthly');
  return { ...entitlement, expiresAt: expires.toISOString(), trial: false };
}

function addPeriod(date: Date, period: Period): Date {
  const next = new Date(date);
  if (period === 'yearly') next.setFullYear(next.getFullYear() + 1);
  else next.setMonth(next.getMonth() + 1);
  return next;
}

function customer(): CustomerInfo {
  const state = load();
  const next = { ...state, plus: settle(state.plus), ai: settle(state.ai) };
  if (JSON.stringify(next) !== JSON.stringify(state)) save(next);
  return withoutExpired({ ...NO_CUSTOMER, plus: next.plus, ai: next.ai });
}

const listeners = new Set<(info: CustomerInfo) => void>();
const emit = () => {
  const info = customer();
  for (const listener of listeners) listener(info);
};

function offering(): Offering {
  const packages: PlanPackage[] = [];
  // EverUs sells one plan, Pro (the top internal tier), as `monthly` and `yearly`.
  for (const tier of ['ai'] as const) {
    for (const period of ['monthly', 'yearly'] as const) {
      const price = PRICES[tier][period];
      packages.push({
        id: `${tier}_${period}`,
        offeringId: OFFERING_ID,
        productId: productIdOf({ tier, period }),
        tier,
        period,
        priceString: peso(price),
        price,
        pricePerMonthString: period === 'yearly' ? peso(Math.round((price / 12) * 100) / 100) : peso(price),
        trialDays: null,
      });
    }
  }
  return { id: OFFERING_ID, packages };
}

/** Plays the store's purchase sheet (so cancelling can be tried too). */
function confirm(title: string, message: string, action: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: action, onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

export const mockPurchases: PurchasesService = {
  mode: 'mock',
  configure() {},
  getCachedCustomerInfo: () => customer(),
  async getCustomerInfo() {
    return customer();
  },
  async refreshCustomerInfo() {
    return customer();
  },
  async getOffering() {
    await delay();
    return offering();
  },

  async purchase(pkg) {
    const ok = await confirm('Test purchase', `EverUs Pro, ${pkg.priceString} (test).\n\nMock store: nothing is charged.`, 'Subscribe');
    if (!ok) throw new PurchaseCancelledError();
    await delay();
    const expiresAt = addPeriod(new Date(), pkg.period).toISOString();
    const entitlement = (tier: Tier): ActiveEntitlement => ({ tier, productId: pkg.productId, period: pkg.period, expiresAt, willRenew: true, trial: false, billingIssue: false, store: 'mock' });
    // AI includes Plus: its products carry both entitlements, as they will in RevenueCat.
    const plus = entitlement('plus');
    const ai = pkg.tier === 'ai' ? entitlement('ai') : null;
    const next: MockState = { plus, ai, receipt: { plus, ai } };
    save(next);
    emit();
    return customer();
  },

  async restore() {
    await delay();
    const state = load();
    save({ ...state, plus: settle(state.receipt.plus), ai: settle(state.receipt.ai) });
    return customer();
  },

  async logIn() {
    return customer();
  },

  async manage() {
    const state = load();
    if (!state.plus && !state.ai) return;
    await new Promise<void>((resolve) => {
      Alert.alert('Test subscription', 'Mock store: nothing is charged.', [
        { text: 'Keep', style: 'cancel', onPress: () => resolve() },
        {
          text: 'Turn off renewal',
          onPress: () => {
            const off = (entitlement: ActiveEntitlement | null) => (entitlement ? { ...entitlement, willRenew: false } : null);
            save({ ...state, plus: off(state.plus), ai: off(state.ai), receipt: { plus: off(state.receipt.plus), ai: off(state.receipt.ai) } });
            emit();
            resolve();
          },
        },
        {
          text: 'End it now',
          style: 'destructive',
          onPress: () => {
            save(EMPTY);
            emit();
            resolve();
          },
        },
      ], { cancelable: true, onDismiss: () => resolve() });
    });
  },

  addListener(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
