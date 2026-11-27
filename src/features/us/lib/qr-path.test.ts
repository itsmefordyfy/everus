import { describe, expect, test } from '@jest/globals';

import { agoParts, formatCountdown, qrPath, QUIET_ZONE } from './qr-path';

describe('qrPath', () => {
  test('draws an invite link as dark squares inside the quiet zone', () => {
    const { path, size } = qrPath(`everus:///link?invite=${'ab'.repeat(32)}`);
    expect(size).toBeGreaterThan(21 + QUIET_ZONE * 2 - 1);
    expect(path.startsWith(`M${QUIET_ZONE} ${QUIET_ZONE}`)).toBe(true);
  });
});

describe('formatCountdown', () => {
  test('minutes and padded seconds, rounded up, never negative', () => {
    expect(formatCountdown(581_200)).toBe('9:42');
    expect(formatCountdown(59_001)).toBe('1:00');
    expect(formatCountdown(-5)).toBe('0:00');
  });
});

describe('agoParts', () => {
  const now = new Date('2026-11-22T12:00:00.000Z');
  test('just now, minutes, hours, days', () => {
    expect(agoParts('2026-11-22T11:59:30.000Z', now)).toEqual({ unit: 'now', value: 0 });
    expect(agoParts('2026-11-22T11:45:00.000Z', now)).toEqual({ unit: 'minutes', value: 15 });
    expect(agoParts('2026-11-22T09:00:00.000Z', now)).toEqual({ unit: 'hours', value: 3 });
    expect(agoParts('2026-11-18T12:00:00.000Z', now)).toEqual({ unit: 'days', value: 4 });
  });
});
