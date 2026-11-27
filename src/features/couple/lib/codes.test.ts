import { describe, expect, test } from '@jest/globals';

import { buildInviteUrl, isInviteCode, msUntilRenewal, parseInviteCode } from './codes';

const CODE = 'ab'.repeat(32);

describe('invite codes', () => {
  test('builds the QR link', () => {
    expect(buildInviteUrl(CODE.toUpperCase())).toBe(`everus:///link?invite=${CODE}`);
    expect(() => buildInviteUrl('123')).toThrow();
  });

  test('reads its own link back, and the variants scanners produce', () => {
    expect(parseInviteCode(buildInviteUrl(CODE))).toBe(CODE);
    expect(parseInviteCode(`everus://link?invite=${CODE}`)).toBe(CODE);
    expect(parseInviteCode(`  everus:///link?x=1&invite=${CODE.toUpperCase()}  `)).toBe(CODE);
    expect(parseInviteCode(`https://everus.fordytechsolutions.com/link?invite=${CODE}`)).toBe(CODE);
  });

  test('accepts the bare code', () => {
    expect(parseInviteCode(CODE)).toBe(CODE);
    expect(isInviteCode(CODE)).toBe(true);
  });

  test('refuses anything else', () => {
    expect(parseInviteCode('')).toBeNull();
    expect(parseInviteCode('hello')).toBeNull();
    expect(parseInviteCode(`pawfetti:///family/join?invite=${CODE}`)).toBeNull();
    expect(parseInviteCode(`http://example.com/link?invite=${CODE}`)).toBeNull();
    expect(parseInviteCode(`everus:///link?invite=${CODE.slice(1)}`)).toBeNull();
    expect(parseInviteCode(`everus:///other?invite=${CODE}`)).toBeNull();
  });

  test('renews a code shortly before it expires', () => {
    const now = new Date('2026-11-22T10:00:00.000Z');
    expect(msUntilRenewal('2026-11-22T10:10:00.000Z', now)).toBe(9.5 * 60_000);
    expect(msUntilRenewal('2026-11-22T10:00:10.000Z', now)).toBe(0);
    expect(msUntilRenewal('nonsense', now)).toBe(0);
  });
});
