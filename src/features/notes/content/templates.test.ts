import { describe, expect, test } from '@jest/globals';

import { firstLine, groupOfLine, isTemplate, nextLine, nextTemplate, NOTE_TEMPLATES, OCCASIONS, OCCASION_TEMPLATES, withLine } from './templates';

describe('templates', () => {
  test('every occasion and quick kind has several distinct lines', () => {
    for (const lines of [...Object.values(NOTE_TEMPLATES), ...Object.values(OCCASION_TEMPLATES)]) {
      expect(lines.length).toBeGreaterThanOrEqual(5);
      expect(new Set(lines).size).toBe(lines.length);
    }
    expect(OCCASIONS.length).toBe(Object.keys(OCCASION_TEMPLATES).length);
  });

  test('no line is shared between two groups (a line names its group)', () => {
    const all = [...Object.values(NOTE_TEMPLATES), ...Object.values(OCCASION_TEMPLATES)].flat();
    expect(new Set(all).size).toBe(all.length);
  });

  test('another line walks the group and wraps round', () => {
    const lines = OCCASION_TEMPLATES.miss_you;
    expect(nextLine('miss_you', lines[0])).toBe(lines[1]);
    expect(nextLine('miss_you', lines[lines.length - 1])).toBe(lines[0]);
    expect(nextLine('miss_you', 'my own words')).toBe(lines[0]);
    expect(nextTemplate('good_night', NOTE_TEMPLATES.good_night[0])).toBe(NOTE_TEMPLATES.good_night[1]);
  });

  test('a line is recognised, with its group, only while it is untouched', () => {
    const line = firstLine('thank_you');
    expect(isTemplate(line)).toBe(true);
    expect(groupOfLine(line)).toBe('thank_you');
    expect(isTemplate(`${line} Really.`)).toBe(false);
    expect(groupOfLine('hello')).toBeNull();
  });

  test('a picked line replaces nothing of the writer’s own', () => {
    const line = firstLine('love_you');
    expect(withLine('', line)).toBe(line);
    expect(withLine('  \n', line)).toBe(line);
    expect(withLine(firstLine('miss_you'), line)).toBe(line);
    expect(withLine('I had a long day.', line)).toBe(`I had a long day.\n\n${line}`);
  });
});
