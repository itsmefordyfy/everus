import { describe, expect, it } from '@jest/globals';

import { mosaicBlock, mosaicChunks } from './mosaic';

const T = 100;
const G = 4;
const BIG = 2 * T + G;

describe('mosaicBlock', () => {
  it('puts the big tile top left and two small ones beside it, then a row of three', () => {
    const { rects, height } = mosaicBlock(6, T, G, true);
    expect(rects).toEqual([
      { index: 0, x: 0, y: 0, size: BIG },
      { index: 1, x: 2 * (T + G), y: 0, size: T },
      { index: 2, x: 2 * (T + G), y: T + G, size: T },
      { index: 3, x: 0, y: 2 * (T + G), size: T },
      { index: 4, x: T + G, y: 2 * (T + G), size: T },
      { index: 5, x: 2 * (T + G), y: 2 * (T + G), size: T },
    ]);
    expect(height).toBe(3 * T + 2 * G);
  });

  it('mirrors the block when the big tile is on the right', () => {
    const { rects } = mosaicBlock(6, T, G, false);
    expect(rects[0]).toEqual({ index: 0, x: T + G, y: 0, size: BIG });
    expect(rects[1].x).toBe(0);
    expect(rects[2].x).toBe(0);
  });

  it('keeps every tile inside the three columns', () => {
    const width = 3 * T + 2 * G;
    for (const left of [true, false]) {
      for (const rect of mosaicBlock(6, T, G, left).rects) {
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.size).toBeLessThanOrEqual(width);
      }
    }
  });

  it('never overlaps two tiles', () => {
    for (const left of [true, false]) {
      const { rects } = mosaicBlock(6, T, G, left);
      for (const a of rects) {
        for (const b of rects) {
          if (a.index >= b.index) continue;
          const apart = a.x + a.size <= b.x || b.x + b.size <= a.x || a.y + a.size <= b.y || b.y + b.size <= a.y;
          expect(apart).toBe(true);
        }
      }
    }
  });

  it('draws a short block in the same order, as tall as what is placed', () => {
    expect(mosaicBlock(1, T, G, true)).toEqual({ rects: [{ index: 0, x: 0, y: 0, size: BIG }], height: BIG });
    expect(mosaicBlock(3, T, G, true).height).toBe(BIG);
    expect(mosaicBlock(4, T, G, true).height).toBe(3 * T + 2 * G);
    expect(mosaicBlock(0, T, G, true)).toEqual({ rects: [], height: 0 });
  });

  it('never places more than six', () => {
    expect(mosaicBlock(9, T, G, true).rects).toHaveLength(6);
  });
});

describe('mosaicChunks', () => {
  it('splits into blocks of six', () => {
    expect(mosaicChunks([1, 2, 3, 4, 5, 6, 7, 8]).map((block) => block.length)).toEqual([6, 2]);
    expect(mosaicChunks([])).toEqual([]);
  });
});
