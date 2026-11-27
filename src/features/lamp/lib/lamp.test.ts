import { describe, expect, it } from '@jest/globals';

import { GLOW_MS, heartWaiting, HEART_FRESH_MS, HOLD_EXPIRES_MS, HOLD_REFRESH_MS, lampBeat, lampMood, partnerTouching, readLampSignal, TORCH_HOLD_MS, torchLit } from './lamp';

describe('readLampSignal', () => {
  it('reads the partner’s down, hold and up', () => {
    expect(readLampSignal({ from: 'them', state: 'down' }, 'me')).toEqual({ from: 'them', state: 'down', kind: 'hold' });
    expect(readLampSignal({ from: 'them', state: 'hold' }, 'me')?.state).toBe('hold');
    expect(readLampSignal({ from: 'them', state: 'up' }, 'me')?.state).toBe('up');
  });

  it('tells a glow from a held touch, and reads a missing or odd kind as held', () => {
    expect(readLampSignal({ from: 'them', state: 'down', kind: 'glow' }, 'me')?.kind).toBe('glow');
    expect(readLampSignal({ from: 'them', state: 'down', kind: 'hold' }, 'me')?.kind).toBe('hold');
    expect(readLampSignal({ from: 'them', state: 'down', kind: 'strobe' }, 'me')?.kind).toBe('hold');
  });

  it('ignores this phone’s own echo and anything malformed', () => {
    expect(readLampSignal({ from: 'me', state: 'down' }, 'me')).toBeNull();
    expect(readLampSignal({ from: 'them', state: 'wave' }, 'me')).toBeNull();
    expect(readLampSignal({ from: 3, state: 'down' }, 'me')).toBeNull();
    expect(readLampSignal({ state: 'down' }, 'me')).toBeNull();
    expect(readLampSignal(null, 'me')).toBeNull();
    expect(readLampSignal('down', 'me')).toBeNull();
  });
});

describe('partnerTouching', () => {
  it('is on while signals keep coming and off once they stop', () => {
    expect(partnerTouching({ state: 'down', at: 1000 }, 1100)).toBe(true);
    expect(partnerTouching({ state: 'hold', at: 1000 }, 1000 + HOLD_EXPIRES_MS - 1)).toBe(true);
    expect(partnerTouching({ state: 'hold', at: 1000 }, 1000 + HOLD_EXPIRES_MS)).toBe(false);
  });

  it('is off after an up, before any signal, and for a time in the future', () => {
    expect(partnerTouching({ state: 'up', at: 1000 }, 1001)).toBe(false);
    expect(partnerTouching(null, 1000)).toBe(false);
    expect(partnerTouching({ state: 'down', at: 5000 }, 1000)).toBe(false);
  });

  it('waits longer for a signal than the sender takes to repeat one', () => {
    expect(HOLD_EXPIRES_MS).toBeGreaterThan(HOLD_REFRESH_MS * 2);
  });
});

describe('lampMood', () => {
  it('names the four cases', () => {
    expect(lampMood(false, false)).toBe('dark');
    expect(lampMood(true, false)).toBe('you');
    expect(lampMood(false, true)).toBe('them');
    expect(lampMood(true, true)).toBe('both');
  });
});

describe('heartWaiting', () => {
  const at = (ms: number) => ({ id: 'n1', deliveredAt: new Date(ms).toISOString() });

  it('a recent heart the partner has not felt yet plays when the lamp opens', () => {
    expect(heartWaiting(at(1_000_000), null, 1_000_000 + 60_000)).toBe(true);
    expect(heartWaiting(at(1_000_000), 'older', 1_000_000 + HEART_FRESH_MS - 1)).toBe(true);
  });

  it('plays once: a heart already felt, an old one, a future one or none do not', () => {
    expect(heartWaiting(at(1_000_000), 'n1', 1_000_000 + 60_000)).toBe(false);
    expect(heartWaiting(at(1_000_000), null, 1_000_000 + HEART_FRESH_MS)).toBe(false);
    expect(heartWaiting(at(5_000_000), null, 1_000_000)).toBe(false);
    expect(heartWaiting(null, null, 1000)).toBe(false);
    expect(heartWaiting({ id: 'x', deliveredAt: 'nonsense' }, null, 1000)).toBe(false);
  });
});

describe('lampBeat', () => {
  it('buzzes for a touch and stays still for a dark lamp', () => {
    expect(lampBeat('dark')).toBeNull();
    for (const mood of ['you', 'them', 'both'] as const) {
      const beat = lampBeat(mood);
      expect(beat).not.toBeNull();
      expect(beat!.taps.length).toBeGreaterThan(0);
      for (const tap of beat!.taps) expect(tap.at).toBeLessThan(beat!.everyMs);
    }
  });

  it('beats faster together than for one touch from them', () => {
    expect(lampBeat('both')!.everyMs).toBeLessThan(lampBeat('them')!.everyMs);
  });

  it('keeps a glow long enough to feel', () => {
    expect(GLOW_MS).toBeGreaterThanOrEqual(3000);
  });
});

describe('torchLit', () => {
  const since = 1_000_000;

  it('lights only once the partner has held their lamp for a moment', () => {
    expect(torchLit(true, since, since)).toBe(false);
    expect(torchLit(true, since, since + TORCH_HOLD_MS - 1)).toBe(false);
    expect(torchLit(true, since, since + TORCH_HOLD_MS)).toBe(true);
    expect(torchLit(true, since, since + 60_000)).toBe(true);
  });

  it('is off the moment they let go, and while nobody touches', () => {
    expect(torchLit(false, since, since + 60_000)).toBe(false);
    expect(torchLit(false, null, since)).toBe(false);
  });

  it('never lights for a quick tap: the hold has to last', () => {
    // Each tap starts a new touch, so rapid taps never reach the hold.
    for (let tap = 0; tap < 5; tap += 1) {
      const start = since + tap * 300;
      expect(torchLit(true, start, start + 200)).toBe(false);
    }
  });

  it('stays off for a touch with no start or a clock that moved backwards', () => {
    expect(torchLit(true, null, since)).toBe(false);
    expect(torchLit(true, since, since - 5_000)).toBe(false);
  });

  it('waits long enough that a tap is not mistaken for a hold, and not so long it feels late', () => {
    expect(TORCH_HOLD_MS).toBeGreaterThanOrEqual(400);
    expect(TORCH_HOLD_MS).toBeLessThanOrEqual(1000);
  });
});
