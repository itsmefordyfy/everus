import { describe, expect, test } from '@jest/globals';

import { canLock, lockMethodFor, RELOCK_AFTER_MS, shouldRelock } from './lock';

const minute = 60_000;

describe('shouldRelock', () => {
  test('locks again after the app was away for more than a minute', () => {
    expect(RELOCK_AFTER_MS).toBe(minute);
    expect(shouldRelock({ lockOn: true, backgroundedAt: 0, now: minute + 1 })).toBe(true);
  });

  test('a minute or less away keeps it open', () => {
    expect(shouldRelock({ lockOn: true, backgroundedAt: 0, now: minute })).toBe(false);
    expect(shouldRelock({ lockOn: true, backgroundedAt: 1_000, now: 30_000 })).toBe(false);
  });

  test('never when the lock is off, or the app never left', () => {
    expect(shouldRelock({ lockOn: false, backgroundedAt: 0, now: 10 * minute })).toBe(false);
    expect(shouldRelock({ lockOn: true, backgroundedAt: null, now: 10 * minute })).toBe(false);
  });

  test('a clock that went backwards does not lock', () => {
    expect(shouldRelock({ lockOn: true, backgroundedAt: 10 * minute, now: 0 })).toBe(false);
  });
});

describe('lockMethodFor', () => {
  test('names what the phone uses', () => {
    expect(lockMethodFor({ os: 'ios', face: true, fingerprint: false })).toBe('faceId');
    expect(lockMethodFor({ os: 'ios', face: false, fingerprint: true })).toBe('touchId');
    expect(lockMethodFor({ os: 'android', face: true, fingerprint: true })).toBe('biometrics');
    expect(lockMethodFor({ os: 'ios', face: false, fingerprint: false })).toBe('passcode');
  });
});

describe('canLock', () => {
  test('needs at least a passcode', () => {
    expect(canLock(0)).toBe(false);
    expect(canLock(1)).toBe(true);
    expect(canLock(3)).toBe(true);
  });
});
