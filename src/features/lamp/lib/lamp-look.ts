/**
 * The lamp's colours. The unlit heart and your own light follow the app's theme and accent (owner, 2026-11-24: "why is the
 * heart lamp black, make it natural to the theme"); your partner's light stays amber and the two of you gold, which is what
 * tells the touches apart. Pure.
 */

import { DEFAULT_LAMP_COLOUR, LAMP_COLOURS, type LampColourId } from './lamp-colours';

/** `base` moved toward `toward` by `share` (0 to 1), as a hex colour; anything that isn't a 3 or 6 digit hex is returned as it was. */
export function mixHex(base: string, toward: string, share: number): string {
  const a = parseHex(base);
  const b = parseHex(toward);
  if (!a || !b) return base;
  const channel = (i: number) => Math.round(a[i] + (b[i] - a[i]) * share);
  return `#${[0, 1, 2].map((i) => channel(i).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function parseHex(value: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (!m) return null;
  const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

export type LampLight = { top: string; bottom: string; glow: string; shine: string; filament: string };

export type LampPalette = {
  /** The glass heart when nothing touches it. */
  off: { body: string; rim: string; filament: string };
  light: { you: LampLight; them: LampLight; both: LampLight };
};

const WHITE = '#FFFFFF';

/**
 * The lamp's colours for a theme's accent (`primary`: burgundy and muted rose by default, or the chosen accent's). Unlit, the
 * glass takes the accent; touched, it lights red (owner, 2026-11-24: "when touching it, make it more red"): vivid red for your
 * own touch, a warmer coral red for your partner's, and a hot red-gold when you are both on it.
 */
export function lampPalette(theme: { primary: string }, colour: LampColourId = DEFAULT_LAMP_COLOUR): LampPalette {
  const { primary } = theme;
  const palette = defaultPalette(primary);
  const chosen = LAMP_COLOURS[colour].light;
  if (!chosen) return palette;
  // The chosen colour (Pro) lights your touch and the partner's (a touch lighter, so the two still differ); together stays red-gold.
  palette.light.you = { ...palette.light.you, ...chosen };
  palette.light.them = { ...palette.light.them, top: mixHex(chosen.top, WHITE, 0.2), bottom: mixHex(chosen.bottom, WHITE, 0.15), glow: chosen.glow };
  return palette;
}

function defaultPalette(primary: string): LampPalette {
  return {
    off: { body: mixHex(primary, WHITE, 0.55), rim: primary, filament: mixHex(primary, WHITE, 0.2) },
    light: {
      you: { top: '#FF7A8A', bottom: '#E0203F', glow: '#FF3355', shine: WHITE, filament: '#FFF1D6' },
      them: { top: '#FF9A7A', bottom: '#EC4B3A', glow: '#FF6A4D', shine: WHITE, filament: '#FFF1D6' },
      both: { top: '#FFD2A0', bottom: '#F2503E', glow: '#FF8A5C', shine: WHITE, filament: '#FFFBEA' },
    },
  };
}
