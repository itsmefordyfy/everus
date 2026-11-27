import { describe, expect, test } from '@jest/globals';

import type { JournalEntryRow } from '@/db/schema';

import { noteFromEntry, SHARE_MAX_LENGTH, shareProblem, sharedNoteText } from './share';

function entry(extra: Partial<JournalEntryRow> = {}): JournalEntryRow {
  return { id: 'e1', kind: 'entry', title: null, body: 'You make Mondays easy.', mood: 2, prompt_id: null, created_at: '2026-11-22T10:00:00.000Z', updated_at: '2026-11-22T10:00:00.000Z', ...extra };
}

describe('sharedNoteText', () => {
  test('the body alone when there is no title', () => {
    expect(sharedNoteText(entry())).toBe('You make Mondays easy.');
  });

  test('a title goes first, separated by a blank line', () => {
    expect(sharedNoteText(entry({ title: ' Monday ', body: ' You make Mondays easy. \n' }))).toBe('Monday\n\nYou make Mondays easy.');
  });

  test('a reflection carries its question so the answer makes sense', () => {
    expect(sharedNoteText(entry({ kind: 'reflection', prompt_id: 'r09', body: 'Saturday, cooking together.' }))).toBe('When did you feel closest to your partner this week?\n\nSaturday, cooking together.');
  });

  test('an untitled gratitude entry carries its heading', () => {
    expect(sharedNoteText(entry({ kind: 'gratitude', body: '1. You\n2. Rain' }))).toBe('Three things I’m grateful for\n\n1. You\n2. Rain');
  });

  test('nothing to share is an empty string', () => {
    expect(sharedNoteText(entry({ body: '  ' }))).toBe('');
  });
});

describe('noteFromEntry', () => {
  test('copies only the words into a love note to the partner: never the mood, date, kind or entry id', () => {
    const note = noteFromEntry(entry({ title: 'Monday' }), { noteId: 'n1', partnerId: 'partner-1' });
    expect(note).toEqual({ id: 'n1', kind: 'note', body: 'Monday\n\nYou make Mondays easy.', media: null, deliver_at: null, to_member: 'partner-1' });
    expect(JSON.stringify(note)).not.toContain('e1');
    expect(Object.keys(note)).not.toContain('mood');
  });

  test('before linking the note waits for the partner (no recipient yet)', () => {
    expect(noteFromEntry(entry(), { noteId: 'n1', partnerId: null }).to_member).toBeNull();
  });

  test('refuses an entry with no words', () => {
    expect(() => noteFromEntry(entry({ body: '' }), { noteId: 'n1', partnerId: null })).toThrow();
  });
});

describe('shareProblem', () => {
  test('empty, too long for one love note, or fine', () => {
    expect(shareProblem(entry({ body: ' ' }))).toBe('empty');
    expect(shareProblem(entry({ body: 'x'.repeat(SHARE_MAX_LENGTH + 1) }))).toBe('too_long');
    expect(shareProblem(entry())).toBeNull();
    expect(() => noteFromEntry(entry({ body: 'x'.repeat(SHARE_MAX_LENGTH + 1) }), { noteId: 'n1', partnerId: null })).toThrow();
  });
});
