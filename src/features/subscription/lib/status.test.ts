import { describe, expect, test } from '@jest/globals';

import { paywallHref, paywallReason, tierOf } from './features';
import { entitlementKey, shouldSharePlan, subscriptionStatus, withoutExpired } from './status';
import { NO_CUSTOMER, type ActiveEntitlement, type CustomerInfo } from './types';

const NOW = new Date('2026-11-22T12:00:00.000Z');
const entitlement = (tier: 'plus' | 'ai', extra: Partial<ActiveEntitlement> = {}): ActiveEntitlement => ({
  tier,
  productId: `${tier}_yearly`,
  period: 'yearly',
  expiresAt: '2027-11-22T12:00:00.000Z',
  willRenew: true,
  trial: false,
  billingIssue: false,
  store: 'app_store',
  ...extra,
});
const customer = (extra: Partial<CustomerInfo>): CustomerInfo => ({ ...NO_CUSTOMER, ...extra });
const NO_COUPLE = { plusUntil: null, aiUntil: null };

describe('subscriptionStatus', () => {
  test('free with nothing anywhere', () => {
    expect(subscriptionStatus(customer({}), NO_COUPLE, NOW)).toEqual({ kind: 'free' });
  });

  test('my own plan: renews or ends', () => {
    expect(subscriptionStatus(customer({ plus: entitlement('plus') }), NO_COUPLE, NOW)).toMatchObject({ kind: 'active', tier: 'plus', payer: 'me', willRenew: true, until: '2027-11-22T12:00:00.000Z' });
    expect(subscriptionStatus(customer({ plus: entitlement('plus', { willRenew: false }) }), NO_COUPLE, NOW)).toMatchObject({ willRenew: false });
  });

  test('AI beats Plus', () => {
    expect(subscriptionStatus(customer({ plus: entitlement('plus'), ai: entitlement('ai') }), NO_COUPLE, NOW)).toMatchObject({ tier: 'ai', payer: 'me' });
  });

  test("the partner's plan through the couple", () => {
    expect(subscriptionStatus(customer({}), { plusUntil: '2027-01-01T00:00:00.000Z', aiUntil: null }, NOW)).toMatchObject({ kind: 'active', tier: 'plus', payer: 'partner', willRenew: null, until: '2027-01-01T00:00:00.000Z' });
  });

  test('a lifetime grant has no end date, and an ended couple plan is free', () => {
    expect(subscriptionStatus(null, { plusUntil: '9999-12-31T23:59:59.000Z', aiUntil: '9999-12-31T23:59:59.000Z' }, NOW)).toMatchObject({ tier: 'ai', until: null });
    expect(subscriptionStatus(null, { plusUntil: '2026-01-01T00:00:00.000Z', aiUntil: null }, NOW)).toEqual({ kind: 'free' });
  });
});

describe('cached customer info', () => {
  test('an entitlement that ran out while the app was closed is dropped', () => {
    const info = customer({ plus: entitlement('plus', { expiresAt: '2026-11-01T00:00:00.000Z' }), ai: entitlement('ai', { expiresAt: null }) });
    expect(withoutExpired(info, NOW)).toMatchObject({ plus: null, ai: { expiresAt: null } });
  });

  test('the key changes with a new plan, a renewal or an end', () => {
    const a = entitlementKey(customer({ plus: entitlement('plus') }));
    const renewed = entitlementKey(customer({ plus: entitlement('plus', { expiresAt: '2028-11-22T12:00:00.000Z' }) }));
    expect(a).not.toBe(renewed);
    expect(entitlementKey(customer({}))).toBe('-|-');
    expect(entitlementKey(null)).toBe('-|-');
  });
});

describe('paywall reasons', () => {
  test('known features pass, anything else is the general paywall', () => {
    expect(paywallReason('albums')).toBe('albums');
    expect(paywallReason(['ai'])).toBe('ai');
    expect(paywallReason('nope')).toBe('plans');
    expect(paywallReason(undefined)).toBe('plans');
    expect(paywallHref('ai')).toBe('/paywall?reason=ai');
    expect(paywallHref()).toBe('/paywall');
    expect(tierOf('ai')).toBe('ai');
    expect(tierOf('themes')).toBe('plus');
  });
});

describe('shouldSharePlan', () => {
  test('a new plan of mine is shared once per couple', () => {
    expect(shouldSharePlan({ lastShared: null, coupleId: 'c1', ownKey: '2027|-' })).toBe(true);
    expect(shouldSharePlan({ lastShared: 'c1|2027|-', coupleId: 'c1', ownKey: '2027|-' })).toBe(false);
    expect(shouldSharePlan({ lastShared: 'c1|2027|-', coupleId: 'c2', ownKey: '2027|-' })).toBe(true);
  });

  test('my plan ending is shared, so the server takes it off the couple', () => {
    expect(shouldSharePlan({ lastShared: 'c1|2027|-', coupleId: 'c1', ownKey: '-|-' })).toBe(true);
  });

  test('nothing of mine and nothing shared before: the partner’s plan is left alone', () => {
    expect(shouldSharePlan({ lastShared: null, coupleId: 'c1', ownKey: '-|-' })).toBe(false);
    expect(shouldSharePlan({ lastShared: 'c0|2027|-', coupleId: 'c1', ownKey: '-|-' })).toBe(false);
  });

  test('forced after a purchase or restore', () => {
    expect(shouldSharePlan({ lastShared: 'c1|2027|-', coupleId: 'c1', ownKey: '2027|-', force: true })).toBe(true);
  });
});
