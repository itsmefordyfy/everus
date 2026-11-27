import { describe, expect, jest, test } from '@jest/globals';

import { coupleTopic, isPartnerNudge } from './realtime';

jest.mock('@/lib/supabase', () => ({ supabase: null }));

describe('couple realtime', () => {
  test('one topic per couple', () => {
    expect(coupleTopic('c1')).toBe('everus:c1');
  });

  test('only the partner’s nudge counts', () => {
    expect(isPartnerNudge({ from: 'b' }, 'a')).toBe(true);
    expect(isPartnerNudge({ from: 'a' }, 'a')).toBe(false);
    expect(isPartnerNudge({}, 'a')).toBe(false);
    expect(isPartnerNudge(null, 'a')).toBe(false);
  });
});
