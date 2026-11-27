import { NativeModules } from 'react-native';

import { NO_CUSTOMER } from '../lib/types';
import { REVENUECAT_API_KEY } from './keys';
import { revenueCatPurchases } from './revenuecat';
import type { PurchasesService } from './service';

/**
 * Which backend this build uses:
 * - RevenueCat when there's a key and the native module is in the build;
 * - in development otherwise, the mock store (labelled as test purchases on the paywall);
 * - in a release build otherwise, nothing: the paywall says plans aren't available and everything Free works.
 *   (A release build never falls back to the mock: it would hand out Plus for free.)
 */
const hasNativePurchases = !!NativeModules.RNPurchases;

// The mock store only exists in development: required inside a `__DEV__` branch, Metro drops the whole module from a
// release bundle (the release script refuses an archive that still carries it, since it would hand out Pro for free).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a conditional require is what keeps the module out of release bundles.
const mockPurchases: PurchasesService | null = __DEV__ ? (require('./mock') as typeof import('./mock')).mockPurchases : null;

if (__DEV__ && process.env.EXPO_OS !== 'web' && REVENUECAT_API_KEY && !hasNativePurchases) {
  console.warn('[purchases] RevenueCat native module not found, using mock purchases. Rebuild the development build to test real purchases.');
}

const usable = process.env.EXPO_OS !== 'web' && !!REVENUECAT_API_KEY && hasNativePurchases;

const unavailable: PurchasesService = {
  mode: 'unavailable',
  configure() {},
  getCachedCustomerInfo: () => NO_CUSTOMER,
  getCustomerInfo: async () => NO_CUSTOMER,
  refreshCustomerInfo: async () => NO_CUSTOMER,
  getOffering: async () => null,
  purchase: () => Promise.reject(new Error('Purchases are not available in this build')),
  restore: async () => NO_CUSTOMER,
  logIn: async () => NO_CUSTOMER,
  manage: async () => {},
  addListener: () => () => {},
};

export const purchases: PurchasesService = usable ? revenueCatPurchases : mockPurchases ?? unavailable;
