/**
 * The heart lamp (owner's request, 2026-11-24, after the lamp in the drama "I'm Not a Robot": two lamps that light up
 * when the other person touches theirs). The rules, with no React Native in them: what the two phones tell each other,
 * how a missing "let go" is told from a held touch, who is touching, and when a heart sent earlier plays.
 */

/** The Broadcast event the two phones use on the lamp channel. */
export const LAMP_EVENT = 'lamp';

/** While a finger stays down, this phone repeats `hold` this often... */
export const HOLD_REFRESH_MS = 800;
/** ...and the other phone treats this long without any signal as "let go" (a lost `up`, a closed app, a dropped connection). */
export const HOLD_EXPIRES_MS = 2500;

/** A pressed-and-held "send a glow" (for people who can't hold a finger down) lasts this long. */
export const GLOW_MS = 5000;

export type LampState = 'down' | 'hold' | 'up';
/** How a touch was made: a finger held on the lamp, or "Send a glow" (a short light that isn't held). */
export type LampKind = 'hold' | 'glow';
export type LampSignal = { from: string; state: LampState; kind: LampKind };

const STATES: readonly string[] = ['down', 'hold', 'up'];

/** The partner's signal in a broadcast payload, or null for this phone's own echo, a malformed one or anything else. */
export function readLampSignal(payload: unknown, me: string): LampSignal | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const { from, state, kind } = payload as { from?: unknown; state?: unknown; kind?: unknown };
  if (typeof from !== 'string' || from === me || typeof state !== 'string' || !STATES.includes(state)) return null;
  // A phone from before glows existed sends no kind: that is a held touch.
  return { from, state: state as LampState, kind: kind === 'glow' ? 'glow' : 'hold' };
}

/** Whether the partner is still touching, given their last signal and when it arrived. */
export function partnerTouching(last: { state: LampState; at: number } | null, now: number): boolean {
  if (!last || last.state === 'up') return false;
  // A clock that moved backwards must not keep a lamp lit for good.
  if (last.at > now) return false;
  return now - last.at < HOLD_EXPIRES_MS;
}

/** What the lamp shows: nobody touching, only me, only them, or both of us at once. */
export type LampMood = 'dark' | 'you' | 'them' | 'both';

export function lampMood(youTouching: boolean, themTouching: boolean): LampMood {
  if (youTouching && themTouching) return 'both';
  if (themTouching) return 'them';
  if (youTouching) return 'you';
  return 'dark';
}

export { HEART_FRESH_MS, heartWaiting } from '@/lib/heart';

/** The haptic beat for a mood, in milliseconds from the start of one beat, and how long one beat lasts. Null: no buzzing. */
export type LampBeat = { taps: readonly { at: number; strong: boolean }[]; everyMs: number };

export function lampBeat(mood: LampMood): LampBeat | null {
  switch (mood) {
    // The partner's touch arrives as a heartbeat in the hand.
    case 'them':
      return { taps: [{ at: 0, strong: true }, { at: 200, strong: false }], everyMs: 1100 };
    // Together: a faster, fuller beat, so it is felt as something shared.
    case 'both':
      return { taps: [{ at: 0, strong: true }, { at: 160, strong: true }], everyMs: 800 };
    // Your own touch: a soft tick, so you know the lamp is taking it.
    case 'you':
      return { taps: [{ at: 0, strong: false }], everyMs: 700 };
    case 'dark':
      return null;
  }
}

/**
 * What the phone's torch does (owner's requests: 2026-11-24 "it should turn on the torch of the phone", "on by default and
 * cannot be modified"; 2026-11-25 "prevent torch from flashing, it should be only continuous lighting when holding, tapping it
 * multiple times will be ignored, it should hold"): the torch lights only once the partner has kept touching their lamp for
 * `TORCH_HOLD_MS`, then stays on, steady, until they let go. A tap, or many quick taps, never lights it, and it never pulses
 * (a glow lights it steadily too, since a glow is a held touch that lasts a few seconds). Your own touch doesn't turn your own
 * torch on. There is no switch. `touchingSince` is when the partner's current, unbroken touch began.
 */
export const TORCH_HOLD_MS = 600;

export function torchLit(partnerTouching: boolean, touchingSince: number | null, now: number): boolean {
  if (!partnerTouching || touchingSince === null) return false;
  const held = now - touchingSince;
  return held >= TORCH_HOLD_MS;
}

/** The camera that drives the torch stays running this long after the light goes out, so a second touch lights it at once. */
export const TORCH_LINGER_MS = 4000;
