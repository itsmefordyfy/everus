import { describe, expect, test } from '@jest/globals';

import type { MilestoneRow } from '@/db/schema';

import { draftFromRow, emptyDraft, isDirty, rowFromDraft, validateMilestone } from './form';

const row: MilestoneRow = {
  id: 'm1',
  shared: 1,
  created_by: null,
  title: 'Our first date',
  date: '2019-03-14',
  kind: 'first_date',
  repeats_yearly: 1,
  remind_days_before: 7,
  icon: null,
  note: 'Coffee that turned into dinner',
  memory_id: 'mem1',
  photo: null,
  photo_remote_path: null, lat: null, lng: null,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  updated_by: null,
  deleted_at: null,
};

describe('validateMilestone', () => {
  test('a complete draft has no errors', () => {
    expect(validateMilestone(draftFromRow(row))).toEqual({});
  });

  test('title and date are required', () => {
    expect(validateMilestone({ ...emptyDraft('custom'), title: '   ' })).toEqual({ title: 'Give it a title.', date: 'Pick the day it happened.' });
  });

  test('a very long title is refused', () => {
    expect(validateMilestone({ ...draftFromRow(row), title: 'x'.repeat(81) }).title).toBe('Keep the title under 80 characters.');
  });
});

describe('emptyDraft', () => {
  test('starts from the kind: its title and whether it repeats', () => {
    expect(emptyDraft('wedding')).toMatchObject({ kind: 'wedding', title: 'Our wedding', repeatsYearly: true, remindDays: null, date: null });
    expect(emptyDraft('custom')).toMatchObject({ kind: 'custom', title: '', repeatsYearly: false });
  });
});

describe('Shared / Only me', () => {
  test('a new milestone is shared, a private one is read back as private', () => {
    expect(emptyDraft().shared).toBe(true);
    expect(draftFromRow({ ...row, shared: 0 }).shared).toBe(false);
    expect(rowFromDraft({ ...emptyDraft(), shared: false, date: '2026-01-01' }, 'x').shared).toBe(0);
  });
});

describe('rowFromDraft', () => {
  test('round-trips a row', () => {
    expect(rowFromDraft(draftFromRow(row), 'm1')).toEqual({
      id: 'm1',
      title: 'Our first date',
      date: '2019-03-14',
      kind: 'first_date',
      repeats_yearly: 1,
      remind_days_before: 7,
      note: 'Coffee that turned into dinner',
      memory_id: 'mem1',
      shared: 1,
      photo: null,
      photo_remote_path: null, lat: null, lng: null,
    });
  });

  test('trims text and stores empty text as null', () => {
    const draft = { ...draftFromRow(row), title: '  Paris  ', note: '   ', memoryId: null, remindDays: null };
    expect(rowFromDraft(draft, 'm1')).toMatchObject({ title: 'Paris', note: null, memory_id: null, remind_days_before: null });
  });
});

describe('isDirty', () => {
  test('a draft equal to where it started is clean, a change makes it dirty', () => {
    const start = draftFromRow(row);
    expect(isDirty(start, { ...start })).toBe(false);
    expect(isDirty(start, { ...start, note: 'changed' })).toBe(true);
  });
});
