/**
 * The lamp's bulb colours (EverUs Pro, owner's list 2026-11-25: "custom lamp colours"). Rose is the lamp as it always was and
 * stays free; the others are Pro. A colour is only the lit glass of your own light: the gradient the heart fills with, and its
 * glow. The shine and the filament stay as they are, and the two of you together stay the lamp's red-gold, so "both" still
 * reads as something shared. Pure data, no React Native.
 */

export const LAMP_COLOUR_IDS = ['rose', 'ruby', 'amber', 'gold', 'lilac', 'sky', 'mint'] as const;
export type LampColourId = (typeof LAMP_COLOUR_IDS)[number];

/** The free default: the lamp's own red, unchanged. */
export const DEFAULT_LAMP_COLOUR: LampColourId = 'rose';

export type LampColour = {
  id: LampColourId;
  name: string;
  /** The round swatch in the picker (mid-tone of the light). */
  swatch: string;
  /** What this colour lights, or null for the default (the lamp keeps its own palette). */
  light: { top: string; bottom: string; glow: string } | null;
};

export const LAMP_COLOURS: Record<LampColourId, LampColour> = {
  rose: { id: 'rose', name: 'Rose', swatch: '#E0203F', light: null },
  ruby: { id: 'ruby', name: 'Ruby', swatch: '#B3123A', light: { top: '#F06A86', bottom: '#9E1236', glow: '#D81E4F' } },
  amber: { id: 'amber', name: 'Amber', swatch: '#F0891A', light: { top: '#FFD27A', bottom: '#EE7A12', glow: '#FFA63A' } },
  gold: { id: 'gold', name: 'Gold', swatch: '#E3B21F', light: { top: '#FFF3B0', bottom: '#D9A515', glow: '#FFD84D' } },
  lilac: { id: 'lilac', name: 'Lilac', swatch: '#9A68DC', light: { top: '#DCBEFF', bottom: '#8F5CD6', glow: '#B488F2' } },
  sky: { id: 'sky', name: 'Sky', swatch: '#3A96E0', light: { top: '#A8DCFF', bottom: '#2F8FDB', glow: '#5DB4F5' } },
  mint: { id: 'mint', name: 'Mint', swatch: '#2FB584', light: { top: '#B6F2D2', bottom: '#2BAE7B', glow: '#5ADBA0' } },
};

export function isLampColourId(value: unknown): value is LampColourId {
  return typeof value === 'string' && (LAMP_COLOUR_IDS as readonly string[]).includes(value);
}
