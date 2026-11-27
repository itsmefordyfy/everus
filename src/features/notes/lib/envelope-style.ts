/**
 * The look of a love letter's sealed envelope (EverUs Pro `seal_styles`, owner's list 2026-11-25: "custom seal colours,
 * monograms and paper types for the letter envelope"): the wax seal's colour, one or two letters pressed into it instead of
 * the EverUs heart, and the paper the envelope is made of. **The sender chooses and the receiver sees it**, so it travels with
 * the note as one small column (`notes.envelope`, migration v11): a versioned JSON text such as
 * `{"v":1,"seal":"ruby","mono":"AL","paper":"linen"}`, holding only the parts that aren't the default. A Free sender, or a
 * letter with the default look, stores nothing (null), so its row is exactly what it always was and an older server or app is
 * never sent anything new. Reading is lenient (anything unknown, malformed or too long falls back, part by part, to the default
 * look) and never gated: a Free receiver sees the sender's styled envelope. Pure, no React Native.
 *
 * The colours below are the seal and paper palette (like the lamp's bulb colours): they are objects on the dark glass stage, not
 * interface colours, so they don't follow light and dark mode. Each ink is checked against its surface in `envelope-style.test.ts`
 * (4.5:1 at least, so "From <name>" and the monogram stay readable). The default seal and paper use the app's own tokens
 * (`primary` and the page's surfaces) and are drawn by the components, hence `null` here.
 */

export const SEAL_IDS = ['rose', 'ruby', 'gold', 'lilac', 'sky', 'mint', 'midnight'] as const;
export type SealId = (typeof SEAL_IDS)[number];
export const PAPER_IDS = ['classic', 'linen', 'kraft', 'blush', 'midnight'] as const;
export type PaperId = (typeof PAPER_IDS)[number];

/** The free defaults: the rose-and-burgundy seal and the white envelope the app has always drawn. */
export const DEFAULT_SEAL: SealId = 'rose';
export const DEFAULT_PAPER: PaperId = 'classic';

export type EnvelopeStyle = {
  seal: SealId;
  /** One or two capital letters pressed into the seal; null shows the EverUs heart. */
  monogram: string | null;
  paper: PaperId;
};

export const DEFAULT_ENVELOPE: EnvelopeStyle = { seal: DEFAULT_SEAL, monogram: null, paper: DEFAULT_PAPER };

/** The longest stored text read at all; a real value is under 70 characters. */
export const ENVELOPE_MAX_LENGTH = 120;
export const MONOGRAM_MAX_LETTERS = 2;

export type SealColour = { name: string; fill: string; ink: string };

/** `null` is the default seal, drawn from the theme. */
export const SEALS: Record<SealId, SealColour | null> = {
  rose: null,
  ruby: { name: 'Ruby', fill: '#A3123A', ink: '#FFFFFF' },
  gold: { name: 'Gold', fill: '#D9AE3A', ink: '#3B2A04' },
  lilac: { name: 'Lilac', fill: '#7B57C2', ink: '#FFFFFF' },
  sky: { name: 'Sky', fill: '#2570B5', ink: '#FFFFFF' },
  mint: { name: 'Mint', fill: '#217F59', ink: '#FFFFFF' },
  midnight: { name: 'Midnight', fill: '#1E2347', ink: '#F4E7C0' },
};

/** The name shown for the default seal. */
export const DEFAULT_SEAL_NAME = 'Rose';

export type PaperColour = {
  name: string;
  /** The front pocket. */
  pocket: string;
  /** The flap. */
  flap: string;
  /** The inside, seen as the flap opens. */
  inside: string;
  /** The outline and fold lines. */
  edge: string;
  /** "From <name>" on the pocket. */
  ink: string;
};

/** `null` is the default white paper, drawn from the theme. */
export const PAPERS: Record<PaperId, PaperColour | null> = {
  classic: null,
  linen: { name: 'Linen', pocket: '#F3EEE4', flap: '#E8E0D0', inside: '#D9CFBB', edge: '#CBBFA8', ink: '#5A4A2E' },
  kraft: { name: 'Kraft', pocket: '#C9A27A', flap: '#B88F63', inside: '#9C7650', edge: '#8A6742', ink: '#3B2814' },
  blush: { name: 'Blush', pocket: '#F9DDE3', flap: '#F1C5CF', inside: '#E3A9B7', edge: '#D993A4', ink: '#6B2A40' },
  midnight: { name: 'Midnight', pocket: '#23284A', flap: '#1A1E3A', inside: '#12152B', edge: '#3A4070', ink: '#F1E7C8' },
};

export const DEFAULT_PAPER_NAME = 'White';

export const isSealId = (value: unknown): value is SealId => typeof value === 'string' && (SEAL_IDS as readonly string[]).includes(value);
export const isPaperId = (value: unknown): value is PaperId => typeof value === 'string' && (PAPER_IDS as readonly string[]).includes(value);

/** Latin letters, with the accented ones names use. English only: nothing else is accepted as a monogram. */
const LETTERS = /^[A-ZÀ-ÖØ-ÞĀ-ſ]+$/;

/** What a monogram field keeps while typing: capital letters only, at most two. Never throws. */
export function typedMonogram(input: string): string {
  let kept = '';
  for (const char of input.toUpperCase()) {
    if (LETTERS.test(char)) kept += char;
    if (kept.length >= MONOGRAM_MAX_LETTERS) break;
  }
  return kept;
}

/** A stored monogram, strictly: one or two capital letters, else null (a third letter or a digit rejects it whole, never trims it). */
export function validMonogram(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase();
  return upper.length >= 1 && upper.length <= MONOGRAM_MAX_LETTERS && LETTERS.test(upper) ? upper : null;
}

/** A style read from a note's `envelope` column (or anything else): each part that isn't recognised is the default. */
export function parseEnvelope(raw: unknown): EnvelopeStyle {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > ENVELOPE_MAX_LENGTH) return DEFAULT_ENVELOPE;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return DEFAULT_ENVELOPE;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return DEFAULT_ENVELOPE;
  const fields = value as Record<string, unknown>;
  // A version this app doesn't know may mean something else by the same names: show the default look rather than guess.
  if (fields.v !== 1) return DEFAULT_ENVELOPE;
  return {
    seal: isSealId(fields.seal) ? fields.seal : DEFAULT_SEAL,
    monogram: validMonogram(fields.mono),
    paper: isPaperId(fields.paper) ? fields.paper : DEFAULT_PAPER,
  };
}

export function isDefaultEnvelope(style: EnvelopeStyle): boolean {
  return style.seal === DEFAULT_SEAL && validMonogram(style.monogram) === null && style.paper === DEFAULT_PAPER;
}

/** Which parts differ from the default, for the analytics event (booleans only: never the letters or colours). */
export function envelopeParts(style: EnvelopeStyle): { seal: boolean; monogram: boolean; paper: boolean } {
  return { seal: style.seal !== DEFAULT_SEAL, monogram: validMonogram(style.monogram) !== null, paper: style.paper !== DEFAULT_PAPER };
}

/** What the note stores: null for the default look (so nothing new is ever sent for it), else the compact versioned JSON. */
export function storedEnvelope(style: EnvelopeStyle): string | null {
  if (isDefaultEnvelope(style)) return null;
  const mono = validMonogram(style.monogram);
  const text = JSON.stringify({
    v: 1,
    ...(style.seal !== DEFAULT_SEAL ? { seal: style.seal } : {}),
    ...(mono ? { mono } : {}),
    ...(style.paper !== DEFAULT_PAPER ? { paper: style.paper } : {}),
  });
  return text.length <= ENVELOPE_MAX_LENGTH ? text : null;
}

/** The style a new letter is sent with: the chosen one while Pro allows it, else the default (the choice itself is kept). */
export function appliedEnvelope(chosen: EnvelopeStyle, allowed: boolean): EnvelopeStyle {
  return allowed ? chosen : DEFAULT_ENVELOPE;
}

/** Sender initials to offer as monograms: the sender's first letter, then the pair (the sender's and the partner's). */
export function suggestMonograms(myName: string, partnerName: string): string[] {
  // The first letter of the name, skipping anything before it (an emoji, a digit).
  const first = (name: string) => typedMonogram(name).slice(0, 1);
  const mine = first(myName);
  const theirs = first(partnerName);
  const out: string[] = [];
  if (mine) out.push(mine);
  if (mine && theirs) out.push(mine + theirs);
  return out;
}

const channel = (value: number) => {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio of two `#RRGGBB` colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}
