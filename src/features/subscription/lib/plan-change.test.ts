import { describe, expect, test } from '@jest/globals';

import { isCurrentPlan, isLongerPlan, isManagedHere, planChangeTiming, playReplacement, whereToManage } from './plan-change';
import type { ActiveEntitlement, PlanPackage } from './types';

const entitlement = (extra: Partial<ActiveEntitlement> = {}): ActiveEntitlement => ({
  tier: 'ai',
  productId: 'monthly',
  period: 'monthly',
  expiresAt: '2027-01-01T00:00:00.000Z',
  willRenew: true,
  trial: false,
  billingIssue: false,
  store: 'play_store',
  ...extra,
});
const pkg = (period: 'monthly' | 'yearly'): PlanPackage => ({ id: period, offeringId: 'default', productId: period, tier: 'ai', period, priceString: '$1', price: 1, pricePerMonthString: null, trialDays: null });

describe('plan change rules', () => {
  test('a longer plan is yearly over monthly; an unknown plan counts as shorter to leave', () => {
    expect(isLongerPlan('monthly', 'yearly')).toBe(true);
    expect(isLongerPlan('yearly', 'monthly')).toBe(false);
    expect(isLongerPlan(null, 'monthly')).toBe(true);
  });

  test('managed here: this platform’s store or the test store, and only with an end date', () => {
    expect(isManagedHere(entitlement({ store: 'play_store' }), 'android')).toBe(true);
    expect(isManagedHere(entitlement({ store: 'play_store' }), 'ios')).toBe(false);
    expect(isManagedHere(entitlement({ store: 'app_store' }), 'ios')).toBe(true);
    expect(isManagedHere(entitlement({ store: 'test_store' }), 'ios')).toBe(true);
    expect(isManagedHere(entitlement({ store: 'mock' }), 'ios')).toBe(true);
    expect(isManagedHere(entitlement({ store: 'promotional' }), 'ios')).toBe(false);
    expect(isManagedHere(entitlement({ expiresAt: null }), 'android')).toBe(false);
  });

  test('the current plan is told by its period', () => {
    expect(isCurrentPlan(pkg('monthly'), entitlement())).toBe(true);
    expect(isCurrentPlan(pkg('yearly'), entitlement())).toBe(false);
    expect(isCurrentPlan(pkg('monthly'), null)).toBe(false);
  });

  test('Google Play replaces the old plan: longer now with credit, shorter at renewal; nothing elsewhere', () => {
    expect(playReplacement(pkg('yearly'), entitlement(), 'android')).toEqual({ oldProductIdentifier: 'monthly', mode: 'WITH_TIME_PRORATION' });
    expect(playReplacement(pkg('monthly'), entitlement({ period: 'yearly', productId: 'yearly' }), 'android')).toEqual({ oldProductIdentifier: 'yearly', mode: 'DEFERRED' });
    expect(playReplacement(pkg('yearly'), entitlement(), 'ios')).toBeNull();
    expect(playReplacement(pkg('yearly'), entitlement({ store: 'app_store' }), 'android')).toBeNull();
    expect(playReplacement(pkg('yearly'), null, 'android')).toBeNull();
    expect(playReplacement(pkg('monthly'), entitlement(), 'android')).toBeNull();
  });

  test('a change took effect now when the returned plan is the new one', () => {
    expect(planChangeTiming(pkg('yearly'), entitlement({ period: 'yearly' }))).toBe('now');
    expect(planChangeTiming(pkg('yearly'), entitlement())).toBe('at_renewal');
  });

  test('where a subscription this phone can’t manage is changed', () => {
    expect(whereToManage(entitlement({ expiresAt: null }))).toBe('granted');
    expect(whereToManage(entitlement({ store: 'promotional' }))).toBe('granted');
    expect(whereToManage(entitlement({ store: 'app_store' }))).toBe('app_store');
    expect(whereToManage(entitlement({ store: 'play_store' }))).toBe('play_store');
    expect(whereToManage(entitlement({ store: 'other' }))).toBe('elsewhere');
  });
});
