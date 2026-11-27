import { describe, expect, it } from '@jest/globals';

import { heartsByMonth, hasHearts, monthStart, type HeartRow } from './hearts-month';
import { LAMP_COLOUR_IDS, LAMP_COLOURS, DEFAULT_LAMP_COLOUR } from './lamp-colours';
import { lampBeat } from './lamp';
import { beatFor, LAMP_RHYTHM_IDS, LAMP_RHYTHMS } from './lamp-rhythm';
import { appliedLampStyle, coupleLampStyle, DEFAULT_LAMP_STYLE, parseLampStyle } from './lamp-style';
import { lampPalette } from './lamp-look';

describe('lamp colours', () => {
  it('has a swatch and a name for every id, and a light for every colour but the free default', () => {
    for (const id of LAMP_COLOUR_IDS) {
      const colour = LAMP_COLOURS[id];
      expect(colour.id).toBe(id);
      expect(colour.name.length).toBeGreaterThan(0);
      expect(colour.swatch).toMatch(/^#[0-9A-F]{6}$/);
      if (id === DEFAULT_LAMP_COLOUR) expect(colour.light).toBeNull();
      else expect(colour.light?.bottom).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('keeps the lamp exactly as it was for the default colour', () => {
    const base = lampPalette({ primary: '#713B4C' });
    expect(lampPalette({ primary: '#713B4C' }, 'rose')).toEqual(base);
  });

  it('lights your touch and the partner’s in the chosen colour, and the two of you stay red-gold', () => {
    const base = lampPalette({ primary: '#713B4C' });
    const sky = lampPalette({ primary: '#713B4C' }, 'sky');
    expect(sky.light.you.bottom).toBe(LAMP_COLOURS.sky.light?.bottom);
    expect(sky.light.you.glow).toBe(LAMP_COLOURS.sky.light?.glow);
    expect(sky.light.them.bottom).not.toBe(base.light.them.bottom);
    expect(sky.light.them.glow).toBe(LAMP_COLOURS.sky.light?.glow);
    expect(sky.light.both).toEqual(base.light.both);
    expect(sky.off).toEqual(base.off);
  });
});

describe('lamp rhythms', () => {
  it('Steady is the lamp as it always was', () => {
    expect(LAMP_RHYTHMS.steady.them).toEqual(lampBeat('them'));
    expect(LAMP_RHYTHMS.steady.both).toEqual(lampBeat('both'));
    expect(beatFor('you', 'steady')).toEqual(lampBeat('you'));
  });

  it('every rhythm is playable: taps inside one cycle in order, a breath, and no torch pattern (the torch never flashes)', () => {
    for (const id of LAMP_RHYTHM_IDS) {
      const rhythm = LAMP_RHYTHMS[id];
      expect(rhythm.name.length).toBeGreaterThan(0);
      for (const beat of [rhythm.them, rhythm.both]) {
        expect(beat.taps.length).toBeGreaterThan(0);
        expect(beat.taps[0].at).toBe(0);
        beat.taps.forEach((tap, i) => {
          expect(tap.at).toBeLessThan(beat.everyMs);
          if (i > 0) expect(tap.at).toBeGreaterThan(beat.taps[i - 1].at);
        });
        // A buzz never starts again before the last tap of the one before it has had a moment.
        expect(beat.everyMs - beat.taps[beat.taps.length - 1].at).toBeGreaterThanOrEqual(300);
      }
      expect('torch' in rhythm).toBe(false);
      expect(rhythm.breathMs.them).toBeGreaterThan(0);
    }
  });

  it('the rhythms differ from one another', () => {
    const shapes = new Set(LAMP_RHYTHM_IDS.map((id) => JSON.stringify(LAMP_RHYTHMS[id].them)));
    expect(shapes.size).toBe(LAMP_RHYTHM_IDS.length);
  });

  it('only the partner’s touch and both of you follow the rhythm; your own tick and the dark do not', () => {
    expect(beatFor('them', 'slow')).toEqual(LAMP_RHYTHMS.slow.them);
    expect(beatFor('both', 'flutter')).toEqual(LAMP_RHYTHMS.flutter.both);
    expect(beatFor('you', 'slow')).toEqual(lampBeat('you'));
    expect(beatFor('dark', 'double')).toBeNull();
  });
});

describe('the saved lamp style', () => {
  it('reads a saved choice, and falls back part by part for anything missing or no longer known', () => {
    expect(parseLampStyle('{"colour":"mint","rhythm":"slow"}')).toEqual({ colour: 'mint', rhythm: 'slow' });
    expect(parseLampStyle('{"colour":"mint"}')).toEqual({ colour: 'mint', rhythm: 'steady' });
    expect(parseLampStyle('{"colour":"neon","rhythm":7}')).toEqual(DEFAULT_LAMP_STYLE);
    expect(parseLampStyle('not json')).toEqual(DEFAULT_LAMP_STYLE);
    expect(parseLampStyle('null')).toEqual(DEFAULT_LAMP_STYLE);
    expect(parseLampStyle(null)).toEqual(DEFAULT_LAMP_STYLE);
  });

  it('is the couple’s: the shared profile row decides, so a partner’s change reaches this phone', () => {
    expect(coupleLampStyle({ lamp_colour: 'lilac', lamp_rhythm: 'double' }, null)).toEqual({ colour: 'lilac', rhythm: 'double' });
    // A row with only one part set (an older app wrote none of them) still reads part by part.
    expect(coupleLampStyle({ lamp_colour: 'mint', lamp_rhythm: null }, null)).toEqual({ colour: 'mint', rhythm: 'steady' });
    // Even when this phone had picked something before it was shared, the row wins.
    expect(coupleLampStyle({ lamp_colour: 'lilac', lamp_rhythm: 'double' }, '{"colour":"mint","rhythm":"slow"}')).toEqual({ colour: 'lilac', rhythm: 'double' });
  });

  it('keeps this phone’s older choice until the shared row has one', () => {
    expect(coupleLampStyle(null, '{"colour":"mint","rhythm":"slow"}')).toEqual({ colour: 'mint', rhythm: 'slow' });
    expect(coupleLampStyle({ lamp_colour: null, lamp_rhythm: null }, '{"colour":"mint","rhythm":"slow"}')).toEqual({ colour: 'mint', rhythm: 'slow' });
    expect(coupleLampStyle(undefined, null)).toEqual(DEFAULT_LAMP_STYLE);
  });

  it('draws the default when Pro is not allowed, and keeps the choice itself', () => {
    const chosen = { colour: 'lilac', rhythm: 'double' } as const;
    expect(appliedLampStyle(chosen, true)).toEqual(chosen);
    expect(appliedLampStyle(chosen, false)).toEqual(DEFAULT_LAMP_STYLE);
  });
});

describe('hearts this month', () => {
  // Wednesday 18 November 2026, midday, in the phone's own time zone.
  const now = new Date(2026, 10, 18, 12, 0, 0);
  const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).toISOString();
  const pulse = (created: string, extra: Partial<HeartRow> = {}): HeartRow => ({ kind: 'pulse', deleted_at: null, created_at: created, deliver_at: null, ...extra });
  const mineIf = (row: HeartRow & { me?: boolean }) => row.me === true;

  it('counts sent and received in this month and the last', () => {
    const rows: (HeartRow & { me?: boolean })[] = [
      { ...pulse(at(2026, 10, 2)), me: true },
      { ...pulse(at(2026, 10, 3)), me: true },
      pulse(at(2026, 10, 4)),
      { ...pulse(at(2026, 9, 30)), me: true },
      pulse(at(2026, 9, 12)),
      pulse(at(2026, 9, 1, 0)),
    ];
    expect(heartsByMonth(rows, mineIf, now)).toEqual({ thisMonth: { sent: 2, received: 1 }, lastMonth: { sent: 1, received: 2 } });
  });

  it('puts the first instant of a month in that month and the last instant of the one before in the one before', () => {
    const first = new Date(monthStart(now, 0)).toISOString();
    const before = new Date(monthStart(now, 0) - 1).toISOString();
    const counts = heartsByMonth([pulse(first), pulse(before)], () => false, now);
    expect(counts.thisMonth.received).toBe(1);
    expect(counts.lastMonth.received).toBe(1);
  });

  it('crosses the year: in January the last month is December', () => {
    const jan = new Date(2027, 0, 10, 9);
    const counts = heartsByMonth([pulse(at(2026, 11, 31, 23)), pulse(at(2027, 0, 1, 0))], () => true, jan);
    expect(counts).toEqual({ thisMonth: { sent: 1, received: 0 }, lastMonth: { sent: 1, received: 0 } });
  });

  it('skips other kinds, deleted rows, older and future months and unreadable times', () => {
    const rows: HeartRow[] = [
      { ...pulse(at(2026, 10, 5)), kind: 'note' },
      pulse(at(2026, 10, 5), { deleted_at: at(2026, 10, 6) }),
      pulse(at(2026, 8, 20)),
      pulse(at(2026, 11, 2)),
      pulse('not a time'),
    ];
    const counts = heartsByMonth(rows, () => true, now);
    expect(counts).toEqual({ thisMonth: { sent: 0, received: 0 }, lastMonth: { sent: 0, received: 0 } });
    expect(hasHearts(counts)).toBe(false);
  });

  it('counts a heart by when it reached the other person when it was scheduled', () => {
    const counts = heartsByMonth([pulse(at(2026, 9, 31, 23), { deliver_at: at(2026, 10, 1, 8) })], () => true, now);
    expect(counts.thisMonth.sent).toBe(1);
    expect(hasHearts(counts)).toBe(true);
  });
});
