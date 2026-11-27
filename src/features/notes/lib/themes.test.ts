import { describe, expect, test } from '@jest/globals';

import { LetterThemeColors } from '@/constants/theme';

import { NOTES_STRINGS } from '../strings';
import { EVENT_THEMES, EVERYDAY_THEMES, heartPath, isLetterTheme, leafPath, LETTER_THEMES, storedTheme, THEME_PATTERNS, themeOf, themeTileSvg } from './themes';

describe('letter themes', () => {
  test('plain first, every other theme has a pattern and colors', () => {
    expect(LETTER_THEMES[0]).toBe('plain');
    for (const theme of LETTER_THEMES.filter((id) => id !== 'plain')) {
      const id = theme as Exclude<typeof theme, 'plain'>;
      expect(THEME_PATTERNS[id].shapes.length).toBeGreaterThan(0);
      expect(LetterThemeColors[id].stops.length).toBeGreaterThanOrEqual(2);
    }
  });

  test('a stored value reads back as a known theme, anything else is plain paper', () => {
    expect(themeOf('hearts')).toBe('hearts');
    expect(themeOf(null)).toBe('plain');
    expect(themeOf('glitter')).toBe('plain');
    expect(themeOf('confetti')).toBe('confetti');
    expect(themeOf(42)).toBe('plain');
    expect(isLetterTheme('sky')).toBe(true);
    expect(storedTheme('plain')).toBeNull();
    expect(storedTheme('roses')).toBe('roses');
  });

  test('the printed tile is plain SVG drawn only from theme data', () => {
    const svg = themeTileSvg('hearts', LetterThemeColors.hearts);
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).toContain('<path d="M');
    expect(svg).not.toMatch(/<script|javascript:|on\w+=/i);
    // A color that somehow carried markup is cut back to what a color can hold.
    expect(themeTileSvg('kraft', { ...LetterThemeColors.kraft, mark: '#fff"/><script>' })).not.toContain('<script>');
  });

  test('a heart path closes and stays inside its box', () => {
    const d = heartPath(10, 10, 8);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    const numbers = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    expect(Math.min(...numbers)).toBeGreaterThanOrEqual(5.9);
    expect(Math.max(...numbers)).toBeLessThanOrEqual(14.1);
  });
});

describe('leaf paths', () => {
  test('a leaf closes and stays near its box', () => {
    const d = leafPath(20, 20, 12, 0.6);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    const numbers = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    expect(Math.min(...numbers)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...numbers)).toBeLessThanOrEqual(30);
  });
});

describe('occasion stationery', () => {
  test('every theme is in exactly one row and has a name', () => {
    expect([...EVERYDAY_THEMES, ...EVENT_THEMES]).toEqual([...LETTER_THEMES]);
    expect(new Set(LETTER_THEMES).size).toBe(LETTER_THEMES.length);
    for (const id of LETTER_THEMES) expect(NOTES_STRINGS.themes.names[id]).toBeTruthy();
  });

  test('the events are the ones asked for, and read back as themselves', () => {
    for (const id of ['christmas', 'valentines', 'anniversary', 'halloween'] as const) {
      expect(EVENT_THEMES).toContain(id);
      expect(themeOf(id)).toBe(id);
      expect(storedTheme(id)).toBe(id);
    }
  });
});

