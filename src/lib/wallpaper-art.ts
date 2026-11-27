/**
 * The theme wallpaper (owner, 2026-11-24: "it should look like an art background, a wallpaper, related to roses, lavender,
 * ocean", on every tab): each theme color has a composed picture drawn in code, laid over a soft wash of the theme.
 * A phone is tall, so a picture is two zones on one 100 x 215 sheet: `top` hugs the top edge and `bottom` the foot,
 * leaving the middle, where the content is, quiet. Pure data; `ThemeWallpaper` draws it, fainter in dark mode.
 */

export type ArtShape =
  | { kind: 'path'; d: string; fill: string; opacity?: number; rotate?: readonly [number, number, number] }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: string; opacity?: number; rotate?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; fill: string; opacity?: number }
  | { kind: 'stroke'; d: string; stroke: string; width: number; opacity?: number };

export const ART_WIDTH = 100;
export const ART_HEIGHT = 215;
/** The zones are drawn on a 140 tall sheet; the bottom one is moved down by this much. */
export const BOTTOM_SHIFT = ART_HEIGHT - 140;

export type Wallpaper = { top: readonly ArtShape[]; bottom: readonly ArtShape[] };

/** A pointed leaf centered on (cx, cy), `size` tall. */
function leafPath(cx: number, cy: number, size: number): string {
  const s = size / 2;
  const p = (x: number, y: number) => `${Math.round((cx + x) * 100) / 100} ${Math.round((cy + y) * 100) / 100}`;
  return `M${p(0, -s)} Q${p(s * 0.75, -s * 0.1)} ${p(0, s)} Q${p(-s * 0.75, -s * 0.1)} ${p(0, -s)} Z`;
}

const round = (value: number) => Math.round(value * 100) / 100;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

type Tones = readonly [string, string, string, string];

/** A rose in bloom seen from above: rings of petals, each ring smaller and deeper than the one outside it, round a dark heart. */
export function rose(cx: number, cy: number, r: number, tones: Tones): ArtShape[] {
  const [outer, middle, inner, core] = tones;
  const ring = (count: number, offset: number, rx: number, ry: number, start: number, fill: string): ArtShape[] =>
    Array.from({ length: count }, (_, index) => {
      const angle = start + (index / count) * 360;
      return {
        kind: 'ellipse' as const,
        cx: round(cx + Math.cos(rad(angle)) * r * offset),
        cy: round(cy + Math.sin(rad(angle)) * r * offset),
        rx: round(r * rx),
        ry: round(r * ry),
        fill,
        rotate: round(angle + 90),
      };
    });
  return [
    { kind: 'circle', cx, cy, r: round(r * 0.95), fill: outer },
    ...ring(7, 0.46, 0.5, 0.62, 0, outer),
    ...ring(6, 0.34, 0.4, 0.5, 24, middle),
    ...ring(5, 0.2, 0.3, 0.36, 50, inner),
    ...ring(4, 0.08, 0.2, 0.24, 14, middle),
    { kind: 'circle', cx, cy, r: round(r * 0.13), fill: core },
    { kind: 'circle', cx: round(cx - r * 0.04), cy: round(cy - r * 0.05), r: round(r * 0.05), fill: inner, opacity: 0.8 },
  ];
}

/** A leaf pointing `angle` degrees round (0 is up). */
export function leaf(cx: number, cy: number, size: number, angle: number, fill: string, opacity = 1): ArtShape {
  return { kind: 'path', d: leafPath(cx, cy, size), fill, opacity, rotate: [angle, cx, cy] };
}

/** A point on a quadratic curve, for placing buds along a stem. */
function along(from: readonly [number, number], control: readonly [number, number], to: readonly [number, number], t: number): [number, number] {
  const u = 1 - t;
  return [u * u * from[0] + 2 * u * t * control[0] + t * t * to[0], u * u * from[1] + 2 * u * t * control[1] + t * t * to[1]];
}

/** A sprig of lavender: a thin stem rising from its base, the top half of it crowded with small buds either side. */
export function lavenderSprig(base: readonly [number, number], top: readonly [number, number], lean: number, tones: Tones, stem: string): ArtShape[] {
  const control: [number, number] = [base[0] + lean, (base[1] + top[1]) / 2];
  const shapes: ArtShape[] = [{ kind: 'stroke', d: `M${base[0]} ${base[1]} Q${round(control[0])} ${round(control[1])} ${top[0]} ${top[1]}`, stroke: stem, width: 0.7, opacity: 0.9 }];
  const buds = 9;
  for (let index = 0; index < buds; index += 1) {
    const t = 0.5 + (index / buds) * 0.5;
    const [x, y] = along(base, control, top, t);
    const side = index % 2 === 0 ? -1 : 1;
    shapes.push({ kind: 'ellipse', cx: round(x + side * 1.9), cy: round(y), rx: 1.6, ry: 3.3, fill: tones[index % tones.length], rotate: side * 24 });
  }
  shapes.push({ kind: 'ellipse', cx: top[0], cy: round(top[1] - 1), rx: 1.5, ry: 3.2, fill: tones[0] });
  return shapes;
}

/** A band of water: a wavy top edge and solid below it, down to the foot of the sheet. */
export function wave(y: number, amplitude: number, shift: number, fill: string, opacity: number): ArtShape {
  let d = `M-5 ${y}`;
  for (let step = 0; step < 5; step += 1) {
    const x = -5 + shift + step * 28;
    const bend = step % 2 === 0 ? -amplitude : amplitude;
    d += ` Q${round(x + 14)} ${round(y + bend * 2)} ${round(x + 28)} ${y}`;
  }
  return { kind: 'path', d: `${d} L110 145 L-5 145 Z`, fill, opacity };
}

const ROSE_TONES: Tones = ['#F2C4CF', '#E39BB0', '#C9627F', '#8E2F4D'];
const ROSE_DEEP: Tones = ['#EBA9BA', '#D97D98', '#B94A69', '#7A2440'];
const LEAF = '#8FB087';
const LEAF_DEEP = '#6F9468';

const petals = (spots: readonly (readonly [number, number, number])[], fill: string): ArtShape[] =>
  spots.map(([x, y, angle]): ArtShape => ({ kind: 'ellipse', cx: x, cy: y, rx: 2, ry: 3.3, fill, opacity: 0.7, rotate: angle }));

const dots = (spots: readonly (readonly [number, number, number])[], fill: string, opacity: number): ArtShape[] =>
  spots.map(([x, y, r]): ArtShape => ({ kind: 'circle', cx: x, cy: y, r, fill, opacity }));

const ROSES: Wallpaper = {
  top: [
    // Foliage first, so the blooms sit on it.
    leaf(70, 6, 22, 250, LEAF, 0.9),
    leaf(76, 30, 20, 160, LEAF_DEEP, 0.85),
    leaf(58, 22, 16, 290, LEAF_DEEP, 0.7),
    leaf(92, 56, 14, 200, LEAF, 0.8),
    ...rose(90, 12, 26, ROSE_TONES),
    ...rose(34, 3, 8, ROSE_DEEP),
    ...petals([[56, 58, 30], [12, 36, 120], [22, 62, 70]], '#E8A9BA'),
  ],
  bottom: [
    leaf(30, 128, 22, 70, LEAF, 0.9),
    leaf(20, 112, 18, 20, LEAF_DEEP, 0.85),
    leaf(40, 138, 15, 100, LEAF_DEEP, 0.7),
    leaf(94, 120, 16, 220, LEAF, 0.85),
    ...rose(6, 130, 24, ROSE_DEEP),
    ...rose(97, 128, 11, ROSE_TONES),
    ...petals([[74, 96, 110], [48, 112, 150], [82, 108, 20], [58, 130, 80]], '#E8A9BA'),
  ],
};

const LAV_TONES: Tones = ['#8F77C9', '#A58BDC', '#B9A2E8', '#7A62B8'];
const LAV_STEM = '#7FA07A';

const LAVENDER: Wallpaper = {
  top: [
    { kind: 'circle', cx: 28, cy: 30, r: 26, fill: '#FFFFFF', opacity: 0.35 },
    ...lavenderSprig([100, -6], [86, 44], -10, LAV_TONES, LAV_STEM),
    ...lavenderSprig([84, -6], [74, 30], -6, LAV_TONES, LAV_STEM),
    ...lavenderSprig([62, -6], [56, 18], -3, LAV_TONES, LAV_STEM),
    ...dots([[40, 50, 2.2], [66, 62, 1.6], [18, 52, 1.4]], '#FFFFFF', 0.7),
  ],
  bottom: [
    { kind: 'circle', cx: 78, cy: 62, r: 14, fill: '#FFFFFF', opacity: 0.3 },
    ...lavenderSprig([6, 146], [10, 82], 4, LAV_TONES, LAV_STEM),
    ...lavenderSprig([20, 148], [26, 96], -5, LAV_TONES, LAV_STEM),
    ...lavenderSprig([34, 148], [38, 110], 3, LAV_TONES, LAV_STEM),
    ...lavenderSprig([60, 148], [56, 108], -3, LAV_TONES, LAV_STEM),
    ...lavenderSprig([76, 148], [82, 90], 6, LAV_TONES, LAV_STEM),
    ...lavenderSprig([94, 146], [90, 76], -4, LAV_TONES, LAV_STEM),
    leaf(14, 134, 14, 340, LAV_STEM, 0.6),
    leaf(86, 134, 14, 20, LAV_STEM, 0.6),
    ...dots([[50, 90, 1.2], [90, 60, 1.8]], '#FFFFFF', 0.7),
  ],
};

const OCEAN: Wallpaper = {
  top: [
    { kind: 'circle', cx: 80, cy: 18, r: 30, fill: '#FFFFFF', opacity: 0.14 },
    { kind: 'circle', cx: 80, cy: 18, r: 18, fill: '#FFFFFF', opacity: 0.2 },
    { kind: 'stroke', d: 'M18 26 Q22 21 26 26 Q30 21 34 26', stroke: '#FFFFFF', width: 1, opacity: 0.85 },
    { kind: 'stroke', d: 'M40 14 Q43 10 46 14 Q49 10 52 14', stroke: '#FFFFFF', width: 0.8, opacity: 0.7 },
    ...dots([[88, 52, 2], [80, 64, 1.2], [94, 40, 1.4], [12, 60, 1]], '#FFFFFF', 0.55),
  ],
  bottom: [
    // The sun low over the water, and its glow.
    { kind: 'circle', cx: 72, cy: 92, r: 40, fill: '#FFFFFF', opacity: 0.16 },
    { kind: 'circle', cx: 72, cy: 92, r: 27, fill: '#FFFFFF', opacity: 0.22 },
    { kind: 'circle', cx: 72, cy: 92, r: 16, fill: '#FFF6DC', opacity: 0.9 },
    wave(98, 3, 0, '#8CC8D6', 0.55),
    wave(106, 3.4, 10, '#6FB5C9', 0.65),
    wave(114, 3.8, 20, '#4F9DB8', 0.75),
    wave(123, 4.2, 6, '#3A87A5', 0.85),
    wave(132, 4.6, 16, '#2C718F', 0.95),
    { kind: 'stroke', d: 'M6 112 Q16 108 26 112 Q36 116 46 112', stroke: '#FFFFFF', width: 0.9, opacity: 0.7 },
    { kind: 'stroke', d: 'M54 121 Q66 117 78 121 Q88 125 98 121', stroke: '#FFFFFF', width: 0.9, opacity: 0.6 },
    { kind: 'stroke', d: 'M60 104 Q72 102 84 104', stroke: '#FFF6DC', width: 1.1, opacity: 0.8 },
    { kind: 'stroke', d: 'M64 109 Q72 107.5 80 109', stroke: '#FFF6DC', width: 0.9, opacity: 0.6 },
    ...dots([[14, 84, 2.4], [22, 70, 1.5], [10, 60, 1]], '#FFFFFF', 0.55),
    { kind: 'ellipse', cx: 14, cy: 136, rx: 5, ry: 3.6, fill: '#F7E3D4', opacity: 0.95 },
    { kind: 'ellipse', cx: 14, cy: 136, rx: 3.2, ry: 2.3, fill: '#EBC6B0', opacity: 0.9 },
  ],
};

const SUNSET: Wallpaper = {
  top: [
    { kind: 'circle', cx: 76, cy: 24, r: 34, fill: '#FFFFFF', opacity: 0.16 },
    { kind: 'circle', cx: 76, cy: 24, r: 22, fill: '#FFE3C2', opacity: 0.45 },
    { kind: 'circle', cx: 76, cy: 24, r: 13, fill: '#FFD08A', opacity: 0.95 },
    { kind: 'ellipse', cx: 30, cy: 20, rx: 22, ry: 3.2, fill: '#FFFFFF', opacity: 0.55 },
    { kind: 'ellipse', cx: 44, cy: 28, rx: 16, ry: 2.6, fill: '#FBD0C4', opacity: 0.7 },
    { kind: 'ellipse', cx: 14, cy: 38, rx: 14, ry: 2.4, fill: '#FFFFFF', opacity: 0.4 },
    { kind: 'stroke', d: 'M50 52 Q53 48 56 52 Q59 48 62 52', stroke: '#8A4632', width: 0.8, opacity: 0.55 },
  ],
  bottom: [
    wave(84, 5, 0, '#F1B79A', 0.55),
    wave(98, 6, 12, '#E49A7C', 0.7),
    wave(112, 6, 4, '#C97660', 0.8),
    wave(126, 7, 18, '#A85A48', 0.9),
    ...dots([[18, 70, 1.2], [60, 62, 1], [88, 74, 1.5]], '#FFFFFF', 0.6),
  ],
};

/** A branch with leaves in pairs along it, rising from `from` to `to`. */
export function branch(from: readonly [number, number], to: readonly [number, number], lean: number, pairs: number, size: number, tones: readonly [string, string], stem: string): ArtShape[] {
  const control: [number, number] = [from[0] + lean, (from[1] + to[1]) / 2];
  const shapes: ArtShape[] = [{ kind: 'stroke', d: `M${from[0]} ${from[1]} Q${round(control[0])} ${round(control[1])} ${to[0]} ${to[1]}`, stroke: stem, width: 0.8, opacity: 0.9 }];
  for (let index = 0; index < pairs; index += 1) {
    const t = 0.25 + (index / pairs) * 0.7;
    const [x, y] = along(from, control, to, t);
    const grow = 1 - (index / pairs) * 0.35;
    shapes.push(leaf(round(x - size * 0.5), round(y), round(size * grow), -55, tones[index % 2], 0.9));
    shapes.push(leaf(round(x + size * 0.5), round(y - 2), round(size * grow), 55, tones[(index + 1) % 2], 0.9));
  }
  shapes.push(leaf(to[0], round(to[1] - size * 0.4), round(size * 0.8), 0, tones[0], 0.9));
  return shapes;
}

const SAGE_TONES = ['#8FB39A', '#6F9A7B'] as const;
const SAGE_STEM = '#5E846B';

const SAGE: Wallpaper = {
  top: [
    { kind: 'circle', cx: 20, cy: 24, r: 28, fill: '#FFFFFF', opacity: 0.3 },
    ...branch([-4, 62], [34, 6], 6, 6, 11, SAGE_TONES, SAGE_STEM),
    ...branch([-6, 40], [16, 2], 4, 4, 9, SAGE_TONES, SAGE_STEM),
    ...branch([104, 50], [74, 8], -6, 5, 10, SAGE_TONES, SAGE_STEM),
    ...dots([[56, 40, 1.4], [90, 70, 1.8], [40, 70, 1.1]], '#FFFFFF', 0.65),
  ],
  bottom: [
    { kind: 'circle', cx: 80, cy: 90, r: 24, fill: '#FFFFFF', opacity: 0.28 },
    ...branch([104, 148], [66, 92], -8, 6, 12, SAGE_TONES, SAGE_STEM),
    ...branch([86, 150], [78, 112], -3, 4, 10, SAGE_TONES, SAGE_STEM),
    ...branch([-4, 148], [26, 100], 6, 5, 11, SAGE_TONES, SAGE_STEM),
    ...branch([14, 150], [8, 114], -2, 3, 9, SAGE_TONES, SAGE_STEM),
    ...dots([[48, 104, 1.3], [58, 84, 1], [30, 80, 1.6]], '#FFFFFF', 0.65),
  ],
};

/** Each theme color's wallpaper. */
export const WALLPAPERS = { rose: ROSES, lavender: LAVENDER, ocean: OCEAN, sunset: SUNSET, sage: SAGE } as const satisfies Record<string, Wallpaper>;
