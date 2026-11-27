import { describe, expect, test } from '@jest/globals';

import { pagedSlice } from './use-paged-list';

describe('pagedSlice', () => {
  const items = Array.from({ length: 45 }, (_, i) => i);
  test('one page first, then one more each time', () => {
    expect(pagedSlice(items, 1).shown).toHaveLength(20);
    expect(pagedSlice(items, 1).remaining).toBe(25);
    expect(pagedSlice(items, 2).shown).toHaveLength(40);
    expect(pagedSlice(items, 3)).toEqual({ shown: items, remaining: 0 });
  });
  test('a short list is drawn whole', () => {
    expect(pagedSlice([1, 2, 3], 1)).toEqual({ shown: [1, 2, 3], remaining: 0 });
  });
});
