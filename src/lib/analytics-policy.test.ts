import { describe, expect, test } from '@jest/globals';

import { analyticsAllowed, analyticsEnvironment, isActivityEvent } from './analytics-policy';

describe('analytics policy', () => {
  test('on outside the EU, EEA, UK and Switzerland, also with no region', () => {
    for (const region of ['PH', 'US', 'CA', 'AU', 'JP', 'BR']) expect(analyticsAllowed(region)).toBe(true);
    expect(analyticsAllowed(null)).toBe(true);
    expect(analyticsAllowed(undefined)).toBe(true);
    expect(analyticsAllowed('')).toBe(true);
  });

  test('off in the EU, EEA, UK and Switzerland, whatever the letter case', () => {
    for (const region of ['DE', 'FR', 'IE', 'ES', 'SE', 'AT', 'NO', 'IS', 'LI', 'GB', 'CH']) expect(analyticsAllowed(region)).toBe(false);
    expect(analyticsAllowed('de')).toBe(false);
    expect(analyticsAllowed('gb')).toBe(false);
  });

  test('environment follows the store-build marker', () => {
    expect(analyticsEnvironment(true)).toBe('production');
    expect(analyticsEnvironment(false)).toBe('preview');
  });

  test('passive events are not activity', () => {
    const passive = new Set(['paywall_viewed']);
    expect(isActivityEvent('paywall_viewed', passive)).toBe(false);
    expect(isActivityEvent('memory_added', passive)).toBe(true);
  });
});
