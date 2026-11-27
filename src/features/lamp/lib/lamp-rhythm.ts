import { lampBeat, type LampBeat, type LampMood } from './lamp';

/**
 * The lamp's heartbeat rhythms (EverUs Pro, owner's list 2026-11-25: "a choice of heartbeat rhythms"). A rhythm is how THIS
 * phone feels the partner's touch: the buzz in the hand and the breathing of the bulb on screen. The torch has no rhythm: it
 * never flashes, it stays on while the partner holds (owner, 2026-11-25). Steady is the lamp as it always was and is free. Your own touch is always the soft tick, whatever the
 * rhythm (it is not their heart). Nothing about the rhythm travels: it is only how this phone plays what arrives. Pure.
 */

export const LAMP_RHYTHM_IDS = ['steady', 'flutter', 'slow', 'double'] as const;
export type LampRhythmId = (typeof LAMP_RHYTHM_IDS)[number];

export const DEFAULT_LAMP_RHYTHM: LampRhythmId = 'steady';

export type LampRhythm = {
  id: LampRhythmId;
  name: string;
  /** One line in the picker. */
  blurb: string;
  /** The buzz while the partner touches, and while the two of you do. */
  them: LampBeat;
  both: LampBeat;
  /** How long one breath of the bulb lasts on screen (ms), while the partner touches and while you both do. */
  breathMs: { them: number; both: number };
};

export const LAMP_RHYTHMS: Record<LampRhythmId, LampRhythm> = {
  // The lamp as it was: lub-dub, then a rest.
  steady: {
    id: 'steady',
    name: 'Steady',
    blurb: 'Lub-dub, the lamp’s own heartbeat',
    them: lampBeat('them') as LampBeat,
    both: lampBeat('both') as LampBeat,
    breathMs: { them: 520, both: 400 },
  },
  flutter: {
    id: 'flutter',
    name: 'Flutter',
    blurb: 'Quick, light taps, like a skipped beat',
    them: { taps: [{ at: 0, strong: true }, { at: 110, strong: false }, { at: 220, strong: false }, { at: 330, strong: false }, { at: 440, strong: false }], everyMs: 1400 },
    both: { taps: [{ at: 0, strong: true }, { at: 100, strong: true }, { at: 200, strong: false }, { at: 300, strong: false }, { at: 400, strong: false }, { at: 500, strong: false }], everyMs: 1000 },
    breathMs: { them: 360, both: 300 },
  },
  slow: {
    id: 'slow',
    name: 'Slow and deep',
    blurb: 'Two long, full beats, like resting together',
    them: { taps: [{ at: 0, strong: true }, { at: 420, strong: true }], everyMs: 2200 },
    both: { taps: [{ at: 0, strong: true }, { at: 380, strong: true }], everyMs: 1600 },
    breathMs: { them: 900, both: 700 },
  },
  double: {
    id: 'double',
    name: 'Double beat',
    blurb: 'Two heartbeats in a row, then a pause',
    them: { taps: [{ at: 0, strong: true }, { at: 150, strong: false }, { at: 450, strong: true }, { at: 600, strong: false }], everyMs: 1600 },
    both: { taps: [{ at: 0, strong: true }, { at: 130, strong: true }, { at: 380, strong: true }, { at: 510, strong: true }], everyMs: 1300 },
    breathMs: { them: 520, both: 400 },
  },
};

export function isLampRhythmId(value: unknown): value is LampRhythmId {
  return typeof value === 'string' && (LAMP_RHYTHM_IDS as readonly string[]).includes(value);
}

/**
 * The buzz for a mood under a rhythm: the partner's touch and the two of you follow the rhythm; your own touch is the lamp's
 * soft tick whatever it is. Null: no buzzing.
 */
export function beatFor(mood: LampMood, rhythm: LampRhythmId): LampBeat | null {
  if (mood === 'them' || mood === 'both') return LAMP_RHYTHMS[rhythm][mood];
  return lampBeat(mood);
}
