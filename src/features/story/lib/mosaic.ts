/**
 * The album's photo mosaic (owner's request, 2026-11-24: "one is big and the others normal, like Instagram"): memories
 * go in blocks of six on a three-column grid, one tile in each block taking 2 x 2 cells and the five others one cell,
 * the big one alternating between the left and the right of the block. Pure: the screen only draws the rectangles.
 */
export const MOSAIC_BLOCK = 6;

export type MosaicRect = {
  /** The memory's place within its block (0 is the big one). */
  index: number;
  x: number;
  y: number;
  /** Tiles are squares. */
  size: number;
};

/**
 * Where the first `count` (at most six) memories of a block go. `tile` is one cell's side, `gap` the space between cells.
 * The big tile is the first memory of the block; a block cut short by the end of the album keeps the same order.
 */
export function mosaicBlock(count: number, tile: number, gap: number, bigOnLeft: boolean): { rects: MosaicRect[]; height: number } {
  const step = tile + gap;
  const big = tile * 2 + gap;
  const bigColumn = bigOnLeft ? 0 : 1;
  const sideColumn = bigOnLeft ? 2 : 0;
  const places: MosaicRect[] = [
    { index: 0, x: bigColumn * step, y: 0, size: big },
    { index: 1, x: sideColumn * step, y: 0, size: tile },
    { index: 2, x: sideColumn * step, y: step, size: tile },
    { index: 3, x: 0, y: 2 * step, size: tile },
    { index: 4, x: step, y: 2 * step, size: tile },
    { index: 5, x: 2 * step, y: 2 * step, size: tile },
  ];
  const rects = places.slice(0, Math.min(count, MOSAIC_BLOCK));
  return { rects, height: rects.reduce((bottom, rect) => Math.max(bottom, rect.y + rect.size), 0) };
}

/** Splits a list into blocks of six. */
export function mosaicChunks<T>(items: readonly T[]): T[][] {
  const blocks: T[][] = [];
  for (let at = 0; at < items.length; at += MOSAIC_BLOCK) blocks.push(items.slice(at, at + MOSAIC_BLOCK));
  return blocks;
}
