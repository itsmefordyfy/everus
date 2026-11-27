/**
 * Letter themes (owner, 2026-11-23: "allow users to add background themes like heart, sky, etc."): the stationery a
 * letter is written on. Each theme is a soft gradient and a small repeating pattern, drawn in code (no pictures to
 * download), described here as data so the app (`LetterBackground`) and the printed page (`print-letter.ts`) draw the
 * same thing. Pure: the colors come from `LetterThemeColors` in constants/theme.ts.
 */

/** Everyday stationery, then the occasions (owner, 2026-11-23: "add events: Christmas, Valentine's, anniversary, Halloween…"). */
export const EVERYDAY_THEMES = ['plain', 'hearts', 'sky', 'roses', 'starry', 'sunset', 'kraft', 'lavender', 'ocean', 'garden', 'confetti', 'moonlight'] as const;
export const EVENT_THEMES = ['christmas', 'valentines', 'anniversary', 'halloween', 'birthday', 'newyear', 'easter', 'thanksgiving'] as const;
export const LETTER_THEMES = [...EVERYDAY_THEMES, ...EVENT_THEMES] as const;
export type LetterThemeId = (typeof LETTER_THEMES)[number];
export type PatternedTheme = Exclude<LetterThemeId, 'plain'>;

/** A color in a theme's own set (`LetterThemeColors[theme]`). */
export type MarkRole = 'mark' | 'mark2' | 'mark3';

export type PatternShape =
  | { kind: 'path'; d: string; fill: MarkRole; opacity?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; fill: MarkRole; opacity?: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: MarkRole; opacity?: number };

export type ThemePattern = { width: number; height: number; shapes: readonly PatternShape[] };

const round = (value: number) => Math.round(value * 100) / 100;

/** A heart centered on (cx, cy), `size` wide. */
export function heartPath(cx: number, cy: number, size: number): string {
  const s = size / 2;
  const p = (x: number, y: number) => `${round(cx + x * s)} ${round(cy + y * s)}`;
  return `M${p(0, 0.85)} C${p(-0.1, 0.75)} ${p(-1, 0.2)} ${p(-1, -0.3)} C${p(-1, -0.75)} ${p(-0.55, -1)} ${p(-0.25, -0.95)} C${p(-0.1, -0.92)} ${p(0, -0.8)} ${p(0, -0.65)} C${p(0, -0.8)} ${p(0.1, -0.92)} ${p(0.25, -0.95)} C${p(0.55, -1)} ${p(1, -0.75)} ${p(1, -0.3)} C${p(1, 0.2)} ${p(0.1, 0.75)} ${p(0, 0.85)} Z`;
}

/** A four-pointed sparkle centered on (cx, cy), `size` tall. */
export function sparklePath(cx: number, cy: number, size: number): string {
  const s = size / 2;
  const w = s * 0.28;
  const p = (x: number, y: number) => `${round(cx + x)} ${round(cy + y)}`;
  return `M${p(0, -s)} Q${p(w * 0.4, -w * 0.4)} ${p(s, 0)} Q${p(w * 0.4, w * 0.4)} ${p(0, s)} Q${p(-w * 0.4, w * 0.4)} ${p(-s, 0)} Q${p(-w * 0.4, -w * 0.4)} ${p(0, -s)} Z`;
}

/** A pointed leaf centered on (cx, cy), `size` tall, leaning with `tilt` (-1 to 1: how far its tip sits to the side). */
export function leafPath(cx: number, cy: number, size: number, tilt = 0): string {
  const s = size / 2;
  const p = (x: number, y: number) => `${round(cx + x)} ${round(cy + y)}`;
  const lean = tilt * s * 0.5;
  return `M${p(lean, -s)} Q${p(s * 0.75, -s * 0.1)} ${p(0, s)} Q${p(-s * 0.75, -s * 0.1)} ${p(lean, -s)} Z`;
}

/** A five-petal flower: petals in `fill`, a heart of `center`. */
function flower(cx: number, cy: number, r: number, fill: MarkRole, center: MarkRole): PatternShape[] {
  const petals: PatternShape[] = [0, 1, 2, 3, 4].map((index) => {
    const angle = (index / 5) * Math.PI * 2 - Math.PI / 2;
    return { kind: 'circle', cx: round(cx + Math.cos(angle) * r), cy: round(cy + Math.sin(angle) * r), r: round(r * 0.9), fill };
  });
  return [...petals, { kind: 'circle', cx, cy, r: round(r * 0.65), fill: center }];
}

function cloud(cx: number, cy: number, w: number, fill: MarkRole, opacity: number): PatternShape[] {
  return [
    { kind: 'ellipse', cx, cy, rx: round(w * 0.5), ry: round(w * 0.16), fill, opacity },
    { kind: 'circle', cx: round(cx - w * 0.16), cy: round(cy - w * 0.1), r: round(w * 0.17), fill, opacity },
    { kind: 'circle', cx: round(cx + w * 0.1), cy: round(cy - w * 0.15), r: round(w * 0.22), fill, opacity },
  ];
}

export const THEME_PATTERNS: Record<PatternedTheme, ThemePattern> = {
  hearts: {
    width: 56,
    height: 56,
    shapes: [
      { kind: 'path', d: heartPath(14, 15, 12), fill: 'mark', opacity: 0.85 },
      { kind: 'path', d: heartPath(42, 43, 8), fill: 'mark2', opacity: 0.55 },
      { kind: 'circle', cx: 43, cy: 13, r: 1.6, fill: 'mark2', opacity: 0.4 },
      { kind: 'circle', cx: 13, cy: 44, r: 1.2, fill: 'mark', opacity: 0.6 },
    ],
  },
  sky: {
    width: 140,
    height: 96,
    shapes: [...cloud(38, 30, 56, 'mark', 0.9), ...cloud(108, 74, 40, 'mark2', 0.85), { kind: 'circle', cx: 96, cy: 20, r: 1.4, fill: 'mark3', opacity: 0.7 }],
  },
  roses: {
    width: 64,
    height: 64,
    shapes: [
      { kind: 'ellipse', cx: 24, cy: 26, rx: 5, ry: 2.4, fill: 'mark3', opacity: 0.8 },
      ...flower(16, 18, 4.2, 'mark', 'mark2'),
      { kind: 'ellipse', cx: 52, cy: 54, rx: 4, ry: 2, fill: 'mark3', opacity: 0.7 },
      ...flower(46, 48, 3.2, 'mark', 'mark2'),
    ],
  },
  starry: {
    width: 72,
    height: 72,
    shapes: [
      { kind: 'path', d: sparklePath(18, 20, 11), fill: 'mark2', opacity: 0.95 },
      { kind: 'circle', cx: 50, cy: 12, r: 1.1, fill: 'mark', opacity: 0.9 },
      { kind: 'circle', cx: 60, cy: 44, r: 0.8, fill: 'mark', opacity: 0.7 },
      { kind: 'circle', cx: 34, cy: 52, r: 1.3, fill: 'mark', opacity: 0.85 },
      { kind: 'path', d: sparklePath(54, 60, 7), fill: 'mark3', opacity: 0.9 },
      { kind: 'circle', cx: 8, cy: 62, r: 0.9, fill: 'mark', opacity: 0.6 },
    ],
  },
  sunset: {
    width: 80,
    height: 80,
    shapes: [
      { kind: 'circle', cx: 20, cy: 22, r: 6, fill: 'mark', opacity: 0.35 },
      { kind: 'circle', cx: 58, cy: 60, r: 4, fill: 'mark2', opacity: 0.4 },
      { kind: 'path', d: sparklePath(62, 18, 8), fill: 'mark', opacity: 0.55 },
      { kind: 'circle', cx: 30, cy: 66, r: 1.4, fill: 'mark3', opacity: 0.7 },
    ],
  },
  kraft: {
    width: 28,
    height: 28,
    shapes: [
      { kind: 'circle', cx: 4, cy: 6, r: 0.7, fill: 'mark', opacity: 0.6 },
      { kind: 'circle', cx: 19, cy: 3, r: 0.5, fill: 'mark3', opacity: 0.5 },
      { kind: 'circle', cx: 12, cy: 16, r: 0.8, fill: 'mark2', opacity: 0.7 },
      { kind: 'circle', cx: 25, cy: 22, r: 0.6, fill: 'mark', opacity: 0.55 },
      { kind: 'ellipse', cx: 9, cy: 23, rx: 3, ry: 0.4, fill: 'mark3', opacity: 0.35 },
    ],
  },
  lavender: {
    width: 60,
    height: 60,
    shapes: [
      ...flower(15, 16, 3.2, 'mark', 'mark3'),
      { kind: 'circle', cx: 44, cy: 12, r: 1.4, fill: 'mark2', opacity: 0.55 },
      ...flower(45, 44, 2.6, 'mark2', 'mark3'),
      { kind: 'path', d: sparklePath(14, 46, 6), fill: 'mark3', opacity: 0.9 },
      { kind: 'circle', cx: 30, cy: 30, r: 1, fill: 'mark', opacity: 0.6 },
    ],
  },
  ocean: {
    width: 120,
    height: 72,
    shapes: [
      { kind: 'ellipse', cx: 30, cy: 20, rx: 16, ry: 1.6, fill: 'mark', opacity: 0.75 },
      { kind: 'ellipse', cx: 36, cy: 26, rx: 10, ry: 1.2, fill: 'mark', opacity: 0.55 },
      { kind: 'ellipse', cx: 92, cy: 52, rx: 18, ry: 1.6, fill: 'mark', opacity: 0.75 },
      { kind: 'ellipse', cx: 84, cy: 58, rx: 10, ry: 1.2, fill: 'mark', opacity: 0.55 },
      { kind: 'circle', cx: 74, cy: 16, r: 2.4, fill: 'mark2', opacity: 0.8 },
      { kind: 'circle', cx: 80, cy: 10, r: 1.4, fill: 'mark2', opacity: 0.7 },
      { kind: 'circle', cx: 14, cy: 56, r: 2, fill: 'mark3', opacity: 0.5 },
    ],
  },
  garden: {
    width: 64,
    height: 64,
    shapes: [
      { kind: 'path', d: leafPath(16, 18, 14, 0.6), fill: 'mark', opacity: 0.85 },
      { kind: 'path', d: leafPath(26, 26, 10, -0.6), fill: 'mark2', opacity: 0.7 },
      { kind: 'path', d: leafPath(48, 46, 14, -0.6), fill: 'mark', opacity: 0.85 },
      { kind: 'path', d: leafPath(38, 54, 9, 0.6), fill: 'mark2', opacity: 0.7 },
      { kind: 'circle', cx: 50, cy: 14, r: 2.4, fill: 'mark3', opacity: 0.95 },
      { kind: 'circle', cx: 12, cy: 50, r: 2, fill: 'mark3', opacity: 0.9 },
    ],
  },
  confetti: {
    width: 90,
    height: 90,
    shapes: [
      { kind: 'circle', cx: 14, cy: 16, r: 3, fill: 'mark', opacity: 0.9 },
      { kind: 'circle', cx: 62, cy: 12, r: 2.2, fill: 'mark2', opacity: 0.9 },
      { kind: 'circle', cx: 40, cy: 38, r: 2.6, fill: 'mark3', opacity: 0.95 },
      { kind: 'ellipse', cx: 76, cy: 40, rx: 4, ry: 1.3, fill: 'mark', opacity: 0.85 },
      { kind: 'ellipse', cx: 20, cy: 56, rx: 4, ry: 1.3, fill: 'mark2', opacity: 0.85 },
      { kind: 'circle', cx: 58, cy: 70, r: 3, fill: 'mark3', opacity: 0.9 },
      { kind: 'path', d: sparklePath(76, 78, 8), fill: 'mark', opacity: 0.8 },
      { kind: 'circle', cx: 30, cy: 80, r: 1.6, fill: 'mark2', opacity: 0.8 },
    ],
  },
  christmas: {
    width: 80,
    height: 80,
    shapes: [
      { kind: 'path', d: leafPath(16, 18, 14, 0.7), fill: 'mark2', opacity: 0.9 },
      { kind: 'path', d: leafPath(27, 21, 12, -0.7), fill: 'mark2', opacity: 0.8 },
      { kind: 'circle', cx: 21, cy: 26, r: 2.4, fill: 'mark', opacity: 0.95 },
      { kind: 'circle', cx: 25, cy: 28, r: 2, fill: 'mark', opacity: 0.9 },
      { kind: 'path', d: sparklePath(60, 20, 11), fill: 'mark3', opacity: 0.95 },
      { kind: 'circle', cx: 44, cy: 46, r: 1.4, fill: 'mark3', opacity: 0.9 },
      { kind: 'circle', cx: 70, cy: 52, r: 1.1, fill: 'mark3', opacity: 0.85 },
      { kind: 'path', d: leafPath(56, 64, 13, 0.7), fill: 'mark2', opacity: 0.85 },
      { kind: 'circle', cx: 52, cy: 70, r: 2.2, fill: 'mark', opacity: 0.95 },
      { kind: 'circle', cx: 16, cy: 62, r: 1.2, fill: 'mark3', opacity: 0.85 },
    ],
  },
  valentines: {
    width: 72,
    height: 72,
    shapes: [
      { kind: 'path', d: heartPath(18, 20, 15), fill: 'mark', opacity: 0.9 },
      { kind: 'path', d: heartPath(52, 14, 8), fill: 'mark2', opacity: 0.85 },
      { kind: 'path', d: heartPath(46, 46, 12), fill: 'mark3', opacity: 0.9 },
      { kind: 'path', d: heartPath(14, 56, 7), fill: 'mark2', opacity: 0.8 },
      { kind: 'path', d: sparklePath(62, 62, 7), fill: 'mark2', opacity: 0.9 },
      { kind: 'circle', cx: 34, cy: 34, r: 1.2, fill: 'mark', opacity: 0.6 },
    ],
  },
  anniversary: {
    width: 76,
    height: 76,
    shapes: [
      { kind: 'path', d: sparklePath(18, 18, 12), fill: 'mark', opacity: 0.95 },
      { kind: 'path', d: heartPath(54, 22, 9), fill: 'mark2', opacity: 0.75 },
      { kind: 'circle', cx: 38, cy: 44, r: 3.4, fill: 'mark', opacity: 0.55 },
      { kind: 'circle', cx: 44, cy: 44, r: 3.4, fill: 'mark', opacity: 0.55 },
      { kind: 'path', d: sparklePath(60, 62, 8), fill: 'mark', opacity: 0.9 },
      { kind: 'path', d: heartPath(16, 60, 8), fill: 'mark2', opacity: 0.7 },
      { kind: 'circle', cx: 62, cy: 46, r: 1.2, fill: 'mark3', opacity: 0.95 },
      { kind: 'circle', cx: 8, cy: 38, r: 1, fill: 'mark3', opacity: 0.9 },
    ],
  },
  halloween: {
    width: 84,
    height: 84,
    shapes: [
      { kind: 'ellipse', cx: 20, cy: 24, rx: 9, ry: 7.5, fill: 'mark', opacity: 0.95 },
      { kind: 'path', d: 'M19 16 L21.5 16 L22.5 12.5 L20 12.5 Z', fill: 'mark2', opacity: 0.9 },
      { kind: 'circle', cx: 17, cy: 23, r: 1.3, fill: 'mark3', opacity: 1 },
      { kind: 'circle', cx: 23, cy: 23, r: 1.3, fill: 'mark3', opacity: 1 },
      { kind: 'path', d: sparklePath(62, 18, 10), fill: 'mark2', opacity: 0.9 },
      { kind: 'circle', cx: 44, cy: 44, r: 8, fill: 'mark2', opacity: 0.18 },
      { kind: 'circle', cx: 70, cy: 52, r: 1.2, fill: 'mark2', opacity: 0.8 },
      { kind: 'ellipse', cx: 60, cy: 68, rx: 7, ry: 5.8, fill: 'mark', opacity: 0.9 },
      { kind: 'circle', cx: 57.5, cy: 67, r: 1, fill: 'mark3', opacity: 1 },
      { kind: 'circle', cx: 62.5, cy: 67, r: 1, fill: 'mark3', opacity: 1 },
      { kind: 'circle', cx: 14, cy: 66, r: 1.1, fill: 'mark2', opacity: 0.8 },
    ],
  },
  birthday: {
    width: 84,
    height: 84,
    shapes: [
      { kind: 'ellipse', cx: 18, cy: 20, rx: 6, ry: 7.5, fill: 'mark', opacity: 0.95 },
      { kind: 'path', d: 'M16 27 L20 27 L18 30 Z', fill: 'mark', opacity: 0.95 },
      { kind: 'ellipse', cx: 56, cy: 30, rx: 5.5, ry: 7, fill: 'mark2', opacity: 0.95 },
      { kind: 'path', d: 'M54 36.5 L58 36.5 L56 39.5 Z', fill: 'mark2', opacity: 0.95 },
      { kind: 'ellipse', cx: 34, cy: 62, rx: 5.5, ry: 7, fill: 'mark3', opacity: 0.95 },
      { kind: 'path', d: 'M32 68.5 L36 68.5 L34 71.5 Z', fill: 'mark3', opacity: 0.95 },
      { kind: 'path', d: sparklePath(70, 62, 9), fill: 'mark', opacity: 0.85 },
      { kind: 'circle', cx: 40, cy: 12, r: 1.8, fill: 'mark2', opacity: 0.85 },
      { kind: 'circle', cx: 10, cy: 54, r: 1.6, fill: 'mark3', opacity: 0.9 },
      { kind: 'circle', cx: 74, cy: 14, r: 1.4, fill: 'mark', opacity: 0.8 },
    ],
  },
  newyear: {
    width: 90,
    height: 90,
    shapes: [
      { kind: 'path', d: sparklePath(20, 20, 14), fill: 'mark', opacity: 0.95 },
      { kind: 'path', d: sparklePath(64, 34, 9), fill: 'mark2', opacity: 0.9 },
      { kind: 'path', d: sparklePath(40, 70, 11), fill: 'mark', opacity: 0.85 },
      { kind: 'circle', cx: 74, cy: 70, r: 1.6, fill: 'mark', opacity: 0.9 },
      { kind: 'circle', cx: 50, cy: 14, r: 1.1, fill: 'mark2', opacity: 0.9 },
      { kind: 'circle', cx: 10, cy: 56, r: 1.3, fill: 'mark3', opacity: 0.9 },
      { kind: 'circle', cx: 78, cy: 12, r: 1.2, fill: 'mark2', opacity: 0.8 },
      { kind: 'circle', cx: 30, cy: 46, r: 0.9, fill: 'mark', opacity: 0.8 },
    ],
  },
  easter: {
    width: 80,
    height: 80,
    shapes: [
      { kind: 'ellipse', cx: 18, cy: 22, rx: 6, ry: 8, fill: 'mark', opacity: 0.95 },
      { kind: 'ellipse', cx: 18, cy: 22, rx: 6, ry: 1.2, fill: 'mark3', opacity: 0.8 },
      { kind: 'ellipse', cx: 58, cy: 36, rx: 5.5, ry: 7.5, fill: 'mark2', opacity: 0.95 },
      { kind: 'ellipse', cx: 58, cy: 36, rx: 5.5, ry: 1.2, fill: 'mark', opacity: 0.7 },
      { kind: 'ellipse', cx: 34, cy: 64, rx: 5.5, ry: 7.5, fill: 'mark3', opacity: 0.95 },
      { kind: 'ellipse', cx: 34, cy: 64, rx: 5.5, ry: 1.2, fill: 'mark2', opacity: 0.8 },
      { kind: 'circle', cx: 66, cy: 14, r: 1.8, fill: 'mark', opacity: 0.85 },
      { kind: 'circle', cx: 10, cy: 56, r: 1.6, fill: 'mark2', opacity: 0.85 },
      { kind: 'circle', cx: 72, cy: 66, r: 1.4, fill: 'mark3', opacity: 0.9 },
    ],
  },
  thanksgiving: {
    width: 76,
    height: 76,
    shapes: [
      { kind: 'path', d: leafPath(16, 18, 16, 0.6), fill: 'mark', opacity: 0.9 },
      { kind: 'path', d: leafPath(54, 24, 14, -0.6), fill: 'mark2', opacity: 0.85 },
      { kind: 'path', d: leafPath(34, 52, 15, 0.6), fill: 'mark3', opacity: 0.9 },
      { kind: 'path', d: leafPath(64, 62, 11, -0.6), fill: 'mark', opacity: 0.8 },
      { kind: 'circle', cx: 12, cy: 58, r: 2.4, fill: 'mark2', opacity: 0.85 },
      { kind: 'circle', cx: 44, cy: 10, r: 1.6, fill: 'mark3', opacity: 0.9 },
    ],
  },
  moonlight: {
    width: 100,
    height: 100,
    shapes: [
      { kind: 'circle', cx: 72, cy: 26, r: 13, fill: 'mark2', opacity: 0.2 },
      { kind: 'path', d: sparklePath(20, 22, 10), fill: 'mark2', opacity: 0.9 },
      { kind: 'circle', cx: 48, cy: 60, r: 1.2, fill: 'mark', opacity: 0.85 },
      { kind: 'circle', cx: 84, cy: 70, r: 1, fill: 'mark', opacity: 0.7 },
      { kind: 'circle', cx: 22, cy: 74, r: 1.4, fill: 'mark3', opacity: 0.8 },
      { kind: 'path', d: sparklePath(60, 86, 7), fill: 'mark', opacity: 0.8 },
      { kind: 'circle', cx: 40, cy: 12, r: 0.9, fill: 'mark', opacity: 0.7 },
    ],
  },
};

export function isLetterTheme(value: unknown): value is LetterThemeId {
  return typeof value === 'string' && (LETTER_THEMES as readonly string[]).includes(value);
}

/** The theme a stored note shows: an unknown or empty value (an older or newer app) is plain paper. */
export function themeOf(value: unknown): LetterThemeId {
  return isLetterTheme(value) ? value : 'plain';
}

/** What a note stores: nothing for plain paper, so older apps and plain letters read the same. */
export function storedTheme(theme: LetterThemeId): string | null {
  return theme === 'plain' ? null : theme;
}

/** Themes with a dark frame (the words still sit on the paper inset; only the frame's own marks change). */
export const DARK_THEMES: ReadonlySet<LetterThemeId> = new Set(['starry', 'moonlight', 'halloween', 'newyear']);

export type ThemeColors = { stops: readonly string[]; mark: string; mark2: string; mark3: string };

const SVG_ATTR = /[^#A-Za-z0-9.,\s-]/g;

/** The pattern tile as SVG markup (the printed page's background). Only theme data is drawn, never anything typed. */
export function themeTileSvg(theme: PatternedTheme, colors: ThemeColors): string {
  const pattern = THEME_PATTERNS[theme];
  const color = (role: MarkRole) => colors[role].replace(SVG_ATTR, '');
  const opacity = (value: number | undefined) => (value === undefined ? '' : ` fill-opacity="${value}"`);
  const shapes = pattern.shapes
    .map((shape) => {
      if (shape.kind === 'path') return `<path d="${shape.d.replace(SVG_ATTR, '')}" fill="${color(shape.fill)}"${opacity(shape.opacity)}/>`;
      if (shape.kind === 'circle') return `<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}" fill="${color(shape.fill)}"${opacity(shape.opacity)}/>`;
      return `<ellipse cx="${shape.cx}" cy="${shape.cy}" rx="${shape.rx}" ry="${shape.ry}" fill="${color(shape.fill)}"${opacity(shape.opacity)}/>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pattern.width}" height="${pattern.height}" viewBox="0 0 ${pattern.width} ${pattern.height}">${shapes}</svg>`;
}
