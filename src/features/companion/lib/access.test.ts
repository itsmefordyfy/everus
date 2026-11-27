import { describe, expect, test } from '@jest/globals';

import { accessFromError, companionAccess, greetingPart } from './access';

describe('companionAccess', () => {
  test('the other modes: not configured first, then a couple, then the AI plan', () => {
    const mode = 'draft' as const;
    expect(companionAccess({ configured: false, status: 'linked', ai: true, mode })).toBe('not_configured');
    expect(companionAccess({ configured: true, status: 'solo', ai: true, mode })).toBe('not_linked');
    expect(companionAccess({ configured: true, status: 'unknown', ai: false, mode })).toBe('not_linked');
    expect(companionAccess({ configured: true, status: 'linked', ai: false, mode })).toBe('no_plan');
    expect(companionAccess({ configured: true, status: 'linked', ai: true, mode })).toBe('ready');
  });

  test('the free chat is open to everyone the server can reach (3 messages without Pro, counted there)', () => {
    expect(companionAccess({ configured: true, status: 'solo', ai: false, mode: 'chat' })).toBe('ready');
    expect(companionAccess({ configured: true, status: 'linked', ai: false })).toBe('ready');
    expect(companionAccess({ configured: false, status: 'linked', ai: true, mode: 'chat' })).toBe('not_configured');
  });

  test('server answers that need a state rather than a retry', () => {
    expect(accessFromError('no_plan')).toBe('no_plan');
    expect(accessFromError('limit')).toBe('limit');
    expect(accessFromError('free_limit')).toBe('free_limit');
    expect(accessFromError('busy')).toBeNull();
  });

  test('greeting by the hour', () => {
    expect(greetingPart(new Date(2026, 10, 22, 8))).toBe('morning');
    expect(greetingPart(new Date(2026, 10, 22, 14))).toBe('afternoon');
    expect(greetingPart(new Date(2026, 10, 22, 22))).toBe('evening');
    expect(greetingPart(new Date(2026, 10, 22, 2))).toBe('evening');
  });
});
