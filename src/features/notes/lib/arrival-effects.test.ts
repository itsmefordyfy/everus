import { describe, expect, test } from '@jest/globals';

import { effectFor, PULSE_EFFECT, reactionEffect } from './arrival-effects';
import { LETTER_THEMES } from './themes';

describe('the effect over an opened letter', () => {
  test('hearts for an ordinary letter, stars for good night, sun for good morning', () => {
    expect(effectFor({ kind: 'note', theme: null }).glyphs).toContain('❤️');
    expect(effectFor({ kind: 'good_night', theme: null }).glyphs).toContain('🌙');
    expect(effectFor({ kind: 'good_morning', theme: undefined }).glyphs).toContain('☀️');
  });

  test('the stationery wins over the kind of note', () => {
    expect(effectFor({ kind: 'good_night', theme: 'christmas' }).glyphs).toContain('❄️');
    expect(effectFor({ kind: 'note', theme: 'halloween' }).glyphs).toContain('🎃');
    expect(effectFor({ kind: 'note', theme: 'valentines' }).glyphs).toContain('💘');
    expect(effectFor({ kind: 'good_morning', theme: 'starry' }).glyphs).toContain('⭐');
  });

  test('every theme has an effect of its own, and an unknown one falls back to the kind', () => {
    for (const theme of LETTER_THEMES.filter((id) => id !== 'plain')) {
      const effect = effectFor({ kind: 'note', theme });
      expect(effect.glyphs.length).toBeGreaterThanOrEqual(3);
    }
    expect(effectFor({ kind: 'good_night', theme: 'glitter' }).glyphs).toContain('🌙');
  });

  test('a pulse floats hearts and a reaction floats its own emoji', () => {
    expect(PULSE_EFFECT.glyphs).toContain('❤️');
    expect(reactionEffect('😂').glyphs.filter((glyph) => glyph === '😂').length).toBeGreaterThanOrEqual(2);
  });
});
