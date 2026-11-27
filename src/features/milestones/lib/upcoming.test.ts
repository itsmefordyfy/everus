import { describe, expect, test } from '@jest/globals';

import type { MilestoneRow, PersonRow } from '@/db/schema';

import { occurrenceOf, splitMilestones, upcomingEvents } from './upcoming';

const at = (day: string, hours = 12) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hours, 0, 0);
};

const base = { created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z', updated_by: null, deleted_at: null };

const milestone = (id: string, date: string, extra: Partial<MilestoneRow> = {}): MilestoneRow => ({
  ...base,
  shared: 1,
  created_by: null,
  id,
  title: id,
  date,
  kind: 'custom',
  repeats_yearly: 0,
  remind_days_before: null,
  icon: null,
  note: null,
  memory_id: null,
  photo: null,
  photo_remote_path: null, lat: null, lng: null,
  ...extra,
});

const person = (id: string, name: string, birthday: string | null): PersonRow => ({
  ...base,
  id,
  display_name: name,
  nickname: null,
  birthday,
  photo: null,
  photo_remote_path: null,
  love_language: null,
  city: null,
  time_zone: null,
});

describe('occurrenceOf', () => {
  test('a one-off milestone ahead counts down to its own day', () => {
    expect(occurrenceOf(milestone('trip', '2026-12-24'), at('2026-11-22'))).toEqual({ date: '2026-12-24', years: 0, inDays: 32 });
  });

  test('a one-off milestone already past has no occurrence', () => {
    expect(occurrenceOf(milestone('trip', '2026-11-21'), at('2026-11-22'))).toBeNull();
  });

  test('a one-off milestone today is today', () => {
    expect(occurrenceOf(milestone('trip', '2026-11-22'), at('2026-11-22'))).toEqual({ date: '2026-11-22', years: 0, inDays: 0 });
  });

  test('a yearly milestone returns on its next anniversary with the years it marks', () => {
    expect(occurrenceOf(milestone('met', '2019-03-14', { repeats_yearly: 1 }), at('2026-11-22'))).toEqual({ date: '2027-03-14', years: 8, inDays: 112 });
  });

  test('a yearly milestone on Feb 29 lands on Feb 28 in a common year', () => {
    expect(occurrenceOf(milestone('leap', '2024-02-29', { repeats_yearly: 1 }), at('2027-01-10'))?.date).toBe('2027-02-28');
  });
});

describe('splitMilestones', () => {
  const now = at('2026-11-22');
  const rows = [
    milestone('first-date', '2019-03-14', { repeats_yearly: 1 }),
    milestone('moved-in', '2021-06-01'),
    milestone('trip', '2026-12-24'),
    milestone('today', '2026-11-22'),
    milestone('wedding', '2024-11-30', { repeats_yearly: 1 }),
  ];

  test('upcoming lists every coming occurrence, soonest first', () => {
    expect(splitMilestones(rows, now).upcoming.map((item) => [item.milestone.id, item.inDays])).toEqual([
      ['today', 0],
      ['wedding', 8],
      ['trip', 32],
      ['first-date', 112],
    ]);
  });

  test('the timeline holds what already happened, newest first, a yearly one included', () => {
    expect(splitMilestones(rows, now).past.map((item) => item.milestone.id)).toEqual(['wedding', 'moved-in', 'first-date']);
  });

  test('a past milestone says how long ago it was', () => {
    const past = splitMilestones(rows, now).past;
    expect(past.find((item) => item.milestone.id === 'moved-in')?.yearsAgo).toBe(5);
    expect(past.find((item) => item.milestone.id === 'wedding')?.yearsAgo).toBe(1);
  });

  test('empty input gives empty lists', () => {
    expect(splitMilestones([], now)).toEqual({ upcoming: [], past: [] });
  });
});

describe('upcomingEvents', () => {
  const now = at('2026-11-22');

  test('merges milestones and birthdays, soonest first, up to the limit', () => {
    const events = upcomingEvents(
      {
        milestones: [milestone('trip', '2026-12-24', { title: 'Paris' }), milestone('met', '2019-03-14', { repeats_yearly: 1, title: 'First date' })],
        people: [person('me', 'Mia', '1995-12-01'), person('leo', 'Leo', '1994-11-25')],
      },
      now,
      3,
    );
    expect(events.map((event) => [event.title, event.inDays])).toEqual([
      ['Leo’s birthday', 3],
      ['Mia’s birthday', 9],
      ['Paris', 32],
    ]);
    expect(events[0]).toMatchObject({ source: 'birthday', kind: 'birthday', personId: 'leo', years: 32 });
  });

  test('a birthday milestone on the same day as a person’s birthday is shown once', () => {
    const events = upcomingEvents(
      { milestones: [milestone('leo-bday', '1994-11-25', { kind: 'birthday', repeats_yearly: 1, title: 'Leo turns' })], people: [person('leo', 'Leo', '1994-11-25')] },
      now,
      5,
    );
    expect(events).toHaveLength(1);
    expect(events[0].source).toBe('milestone');
  });

  test('a person without a birthday adds nothing', () => {
    expect(upcomingEvents({ milestones: [], people: [person('me', 'Mia', null)] }, now, 5)).toEqual([]);
  });

  test('a malformed birthday is skipped, not thrown', () => {
    expect(upcomingEvents({ milestones: [], people: [person('me', 'Mia', 'soon')] }, now, 5)).toEqual([]);
  });
});
