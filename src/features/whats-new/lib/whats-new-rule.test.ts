import { describe, expect, test } from '@jest/globals';

import { whatsNewAction } from './whats-new-rule';

const base = { version: '1.3', lastSeen: '1.2', onboarded: true, hasNotes: true, pathname: '/' };

describe('whatsNewAction', () => {
  test('shows once on Home after an update', () => {
    expect(whatsNewAction(base)).toBe('show');
  });
  test('waits while another screen is up', () => {
    expect(whatsNewAction({ ...base, pathname: '/onboarding' })).toBe('wait');
  });
  test('does nothing once this version was seen', () => {
    expect(whatsNewAction({ ...base, lastSeen: '1.3' })).toBe('none');
  });
  test('a fresh install is marked, not shown', () => {
    expect(whatsNewAction({ ...base, lastSeen: null, onboarded: false })).toBe('mark');
  });
  test('a version with no notes writes nothing', () => {
    expect(whatsNewAction({ ...base, hasNotes: false })).toBe('none');
  });
});
