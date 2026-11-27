import { describe, expect, test } from '@jest/globals';

import type { JournalEntryRow } from '@/db/schema';

import { entryRowFromDraft, entryTitle, filterEntries, groupEntriesByMonth, monthKeyOf, validateEntry } from './entries';

const at = (day: string, hour = 12) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).toISOString();

function entry(id: string, extra: Partial<JournalEntryRow> = {}): JournalEntryRow {
  return { id, kind: 'entry', title: null, body: 'A quiet day', mood: null, prompt_id: null, created_at: at('2026-11-10'), updated_at: at('2026-11-10'), ...extra };
}

describe('groupEntriesByMonth', () => {
  test('groups by the local month written, newest month first, keeping the order inside', () => {
    const groups = groupEntriesByMonth(
      [
        entry('a', { created_at: at('2026-11-20') }),
        entry('b', { created_at: at('2026-11-02') }),
        entry('c', { created_at: at('2026-10-31', 23) }),
        entry('d', { created_at: at('2025-12-01') }),
      ],
      (key) => key,
    );
    expect(groups.map((group) => [group.key, group.data.map((row) => row.id)])).toEqual([
      ['2026-11', ['a', 'b']],
      ['2026-10', ['c']],
      ['2025-12', ['d']],
    ]);
  });

  test('uses local time, not UTC, for the month', () => {
    // Late on the last evening of October is still October where it was written.
    expect(monthKeyOf(at('2026-10-31', 23))).toBe('2026-10');
  });

  test('names the month with the given formatter', () => {
    expect(groupEntriesByMonth([entry('a')], (key) => `month ${key}`)[0].title).toBe('month 2026-11');
  });
});

describe('filterEntries', () => {
  const entries = [
    entry('j', { kind: 'entry', title: 'Sunday', body: 'Long walk by the bay' }),
    entry('g', { kind: 'gratitude', body: '1. Coffee in bed\n2. Rain\n3. Her laugh' }),
    entry('r', { kind: 'reflection', prompt_id: 'r27', body: 'The dog and the sprinkler' }),
    entry('n', { kind: 'note', body: 'Café list: try the one near the park' }),
  ];

  test('all kinds by default', () => {
    expect(filterEntries(entries, { kind: 'all', query: '' }).map((row) => row.id)).toEqual(['j', 'g', 'r', 'n']);
  });

  test('one kind', () => {
    expect(filterEntries(entries, { kind: 'gratitude', query: '' }).map((row) => row.id)).toEqual(['g']);
  });

  test('search matches title and body, any case, every word', () => {
    expect(filterEntries(entries, { kind: 'all', query: 'SUNDAY bay' }).map((row) => row.id)).toEqual(['j']);
    expect(filterEntries(entries, { kind: 'all', query: 'rain laugh' }).map((row) => row.id)).toEqual(['g']);
    expect(filterEntries(entries, { kind: 'all', query: 'rain bay' })).toEqual([]);
  });

  test('search ignores accents', () => {
    expect(filterEntries(entries, { kind: 'all', query: 'cafe' }).map((row) => row.id)).toEqual(['n']);
  });

  test('search also finds a reflection by its prompt', () => {
    expect(filterEntries(entries, { kind: 'all', query: 'really laugh' }).map((row) => row.id)).toEqual(['r']);
  });

  test('search and kind together', () => {
    expect(filterEntries(entries, { kind: 'note', query: 'walk' })).toEqual([]);
  });
});

describe('entryTitle', () => {
  test('the title, else the prompt, else the gratitude heading, else the first line', () => {
    expect(entryTitle(entry('a', { title: '  Sunday ' }))).toBe('Sunday');
    expect(entryTitle(entry('b', { kind: 'reflection', prompt_id: 'r01' }))).toMatch(/^What moment/);
    expect(entryTitle(entry('c', { kind: 'gratitude', body: '1. Rain' }))).toBe('Three things I’m grateful for');
    expect(entryTitle(entry('d', { body: '\n  First line\nSecond' }))).toBe('First line');
    expect(entryTitle(entry('e', { body: null }))).toBe('Untitled');
  });
});

describe('validateEntry', () => {
  test('needs some words', () => {
    expect(validateEntry({ kind: 'entry', title: '', body: '   ' })).toEqual({ body: 'Write something before saving.' });
    expect(validateEntry({ kind: 'entry', title: 'Just a title', body: '' })).toEqual({});
    expect(validateEntry({ kind: 'entry', title: '', body: 'Words' })).toEqual({});
  });

  test('an untouched gratitude template counts as empty', () => {
    expect(validateEntry({ kind: 'gratitude', title: '', body: '1. \n2. \n3. ' })).toEqual({ body: 'Write something before saving.' });
    expect(validateEntry({ kind: 'gratitude', title: '', body: '1. Rain\n2. \n3. ' })).toEqual({});
  });
});

describe('entryRowFromDraft', () => {
  test('trims, empties to null, and keeps the prompt only for a reflection', () => {
    expect(entryRowFromDraft('id1', { kind: 'entry', title: '  ', body: ' Hello \n', mood: 4, promptId: 'r01' })).toEqual({
      id: 'id1',
      kind: 'entry',
      title: null,
      body: 'Hello',
      mood: 4,
      prompt_id: null,
    });
    expect(entryRowFromDraft('id2', { kind: 'reflection', title: 'T', body: 'B', mood: null, promptId: 'r01' })).toMatchObject({ prompt_id: 'r01', mood: null });
  });
});
