import { describe, expect, test } from '@jest/globals';

import { productIdOf, productPlan, yearlySaving } from './products';

describe('productPlan', () => {
  test('EverUs Pro: the bare yearly and monthly products, in every id form', () => {
    expect(productPlan('yearly')).toEqual({ tier: 'ai', period: 'yearly' });
    expect(productPlan('monthly')).toEqual({ tier: 'ai', period: 'monthly' });
    expect(productPlan('everus_pro_yearly')).toEqual({ tier: 'ai', period: 'yearly' });
    expect(productPlan('com.fordytechsolutions.everus.monthly')).toEqual({ tier: 'ai', period: 'monthly' });
    expect(productPlan('yearly:p1y')).toEqual({ tier: 'ai', period: 'yearly' });
  });

  test('the four spec ids', () => {
    expect(productPlan('plus_monthly')).toEqual({ tier: 'plus', period: 'monthly' });
    expect(productPlan('plus_yearly')).toEqual({ tier: 'plus', period: 'yearly' });
    expect(productPlan('ai_monthly')).toEqual({ tier: 'ai', period: 'monthly' });
    expect(productPlan('ai_yearly')).toEqual({ tier: 'ai', period: 'yearly' });
  });

  test('reverse-DNS and Google Play base-plan forms', () => {
    expect(productPlan('com.fordytechsolutions.everus.ai_yearly')).toEqual({ tier: 'ai', period: 'yearly' });
    expect(productPlan('plus_monthly:p1m')).toEqual({ tier: 'plus', period: 'monthly' });
    expect(productPlan('plus:yearly')).toEqual({ tier: 'plus', period: 'yearly' });
    expect(productPlan('everus_ai_monthly')).toEqual({ tier: 'ai', period: 'monthly' });
  });

  test('anything else is not an EverUs plan', () => {
    expect(productPlan('lifetime')).toBeNull();
    expect(productPlan('weekly')).toBeNull();
    expect(productPlan('plus_weekly')).toBeNull();
    expect(productPlan('surplus_monthly_x')).toBeNull();
    expect(productPlan('')).toBeNull();
  });

  test('round trip', () => {
    expect(productPlan(productIdOf({ tier: 'ai', period: 'monthly' }))).toEqual({ tier: 'ai', period: 'monthly' });
  });
});

describe('yearlySaving', () => {
  test('a whole percent against twelve months', () => {
    expect(yearlySaving(149, 999)).toBe(44);
  });

  test('none when unknown or not cheaper', () => {
    expect(yearlySaving(null, 999)).toBeNull();
    expect(yearlySaving(100, 1200)).toBeNull();
    expect(yearlySaving(100, 1300)).toBeNull();
  });
});
