import { describe, expect, test } from '@jest/globals';

import { pickProEntitlement } from './entitlement';

describe('pickProEntitlement', () => {
  test('the entitlement with the expected id wins', () => {
    expect(pickProEntitlement({ other: 'o', everus_pro: 'p' }, 'everus_pro')).toBe('p');
  });

  test('a differently named active entitlement still counts: EverUs sells only Pro', () => {
    expect(pickProEntitlement({ 'EverUs Pro': 'p' }, 'everus_pro')).toBe('p');
  });

  test('nothing active is nothing', () => {
    expect(pickProEntitlement({}, 'everus_pro')).toBeUndefined();
  });
});
