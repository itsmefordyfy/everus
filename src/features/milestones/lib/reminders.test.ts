import { describe, expect, test } from '@jest/globals';

import type { MilestoneRow, PersonRow } from '@/db/schema';

import { buildMilestoneReminders, MAX_MILESTONE_REMINDERS, type MilestoneReminderInput } from './reminders';

const at = (day: string, hours = 12, minutes = 0) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hours, minutes, 0);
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

const input = (extra: Partial<MilestoneReminderInput> = {}): MilestoneReminderInput => ({
  startDate: null,
  milestones: [],
  people: [],
  me: 'me',
  coupleNames: 'Mia & Leo',
  anniversaryDaysBefore: 7,
  birthdayDaysBefore: 7,
  ...extra,
});

describe('buildMilestoneReminders', () => {
  test('the monthsary is the next monthly return that is not a year, with a heads-up', () => {
    const reminders = buildMilestoneReminders(input({ startDate: '2025-12-14', monthsary: true, anniversaryDaysBefore: 3 }), at('2026-11-22'));
    // 12 months is the anniversary, not a monthsary; the next monthly day is 14 January 2027 (13 months).
    const ids = reminders.map((reminder) => reminder.id).filter((id) => id.includes('monthsary'));
    expect(ids).toEqual(['milestone:monthsary:2027-01-14:before', 'milestone:monthsary:2027-01-14']);
    expect(reminders.find((reminder) => reminder.id.endsWith('2027-01-14:before'))?.at).toEqual(at('2027-01-11', 9));
  });

  test('a milestone with no lead time of its own warns by the Settings heads-up', () => {
    const reminders = buildMilestoneReminders(input({ milestones: [milestone('trip', '2026-12-20')], milestoneDaysBefore: 3 }), at('2026-11-22'));
    expect(reminders.map((reminder) => reminder.at)).toEqual([at('2026-12-17', 9), at('2026-12-20', 9)]);
    expect(buildMilestoneReminders(input({ milestones: [milestone('trip', '2026-12-20')] }), at('2026-11-22'))).toEqual([]);
  });

  test('nothing to remember, nothing scheduled', () => {
    expect(buildMilestoneReminders(input(), at('2026-11-22'))).toEqual([]);
  });

  test('the anniversary of the start date at 9:00 on the day, and the heads-up days before', () => {
    const reminders = buildMilestoneReminders(input({ startDate: '2023-12-14' }), at('2026-11-22'));
    expect(reminders.map((r) => [r.id, r.at.getTime()])).toEqual([
      ['milestone:anniversary:2026-12-14:before', at('2026-12-07', 9).getTime()],
      ['milestone:anniversary:2026-12-14', at('2026-12-14', 9).getTime()],
    ]);
    expect(reminders[1]).toMatchObject({ title: 'Happy 3rd anniversary', body: 'Mia & Leo: 3 years together today.', url: '/' });
  });

  test('no heads-up when it is switched off or already passed', () => {
    expect(buildMilestoneReminders(input({ startDate: '2023-12-14', anniversaryDaysBefore: null }), at('2026-11-22')).map((r) => r.id)).toEqual(['milestone:anniversary:2026-12-14']);
    expect(buildMilestoneReminders(input({ startDate: '2023-11-25' }), at('2026-11-22')).map((r) => r.id)).toEqual(['milestone:anniversary:2026-11-25']);
  });

  test('a reminder whose 9:00 has passed today is left out', () => {
    expect(buildMilestoneReminders(input({ startDate: '2023-11-22' }), at('2026-11-22', 10))).toEqual([]);
    expect(buildMilestoneReminders(input({ startDate: '2023-11-22' }), at('2026-11-22', 8, 59)).map((r) => r.id)).toEqual(['milestone:anniversary:2026-11-22']);
  });

  test('a milestone with a reminder: N days before and on the day', () => {
    const reminders = buildMilestoneReminders(input({ milestones: [milestone('trip', '2026-12-24', { title: 'Paris', remind_days_before: 3 })] }), at('2026-11-22'));
    expect(reminders.map((r) => [r.id, r.at.getTime(), r.title])).toEqual([
      ['milestone:trip:2026-12-24:before', at('2026-12-21', 9).getTime(), 'Paris'],
      ['milestone:trip:2026-12-24', at('2026-12-24', 9).getTime(), 'Paris'],
    ]);
    expect(reminders[0].url).toBe('/milestones/trip');
  });

  test('"on the day" is a single reminder', () => {
    expect(buildMilestoneReminders(input({ milestones: [milestone('trip', '2026-12-24', { remind_days_before: 0 })] }), at('2026-11-22')).map((r) => r.id)).toEqual(['milestone:trip:2026-12-24']);
  });

  test('a milestone without a reminder, or already past, schedules nothing', () => {
    const milestones = [milestone('quiet', '2026-12-24'), milestone('gone', '2026-01-01', { remind_days_before: 1 })];
    expect(buildMilestoneReminders(input({ milestones }), at('2026-11-22'))).toEqual([]);
  });

  test('a yearly milestone is reminded on its next return, with its years', () => {
    const reminders = buildMilestoneReminders(input({ milestones: [milestone('met', '2019-03-14', { repeats_yearly: 1, remind_days_before: 0, title: 'First date' })] }), at('2026-11-22'));
    expect(reminders).toEqual([{ id: 'milestone:met:2027-03-14', at: at('2027-03-14', 9), title: 'First date', body: '8 years today.', url: '/milestones/met' }]);
  });

  test('the partner’s birthday, never my own', () => {
    const reminders = buildMilestoneReminders(input({ people: [person('me', 'Mia', '1995-12-01'), person('leo', 'Leo', '1994-12-20')] }), at('2026-11-22'));
    expect(reminders.map((r) => [r.id, r.title])).toEqual([
      ['milestone:birthday:leo:2026-12-20:before', 'Leo’s birthday is coming'],
      ['milestone:birthday:leo:2026-12-20', 'Leo’s birthday is today'],
    ]);
  });

  test('keeps only the soonest, so the phone’s limit on pending notifications is never reached', () => {
    const milestones = Array.from({ length: 40 }, (_, index) => milestone(`m${index}`, `2027-01-${String((index % 28) + 1).padStart(2, '0')}`, { remind_days_before: 1 }));
    const reminders = buildMilestoneReminders(input({ milestones }), at('2026-11-22'));
    expect(reminders).toHaveLength(MAX_MILESTONE_REMINDERS);
    const times = reminders.map((r) => r.at.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  test('ids are unique', () => {
    const reminders = buildMilestoneReminders(
      input({ startDate: '2023-12-14', milestones: [milestone('a', '2026-12-14', { remind_days_before: 7 })], people: [person('leo', 'Leo', '1994-12-14')] }),
      at('2026-11-22'),
    );
    expect(new Set(reminders.map((r) => r.id)).size).toBe(reminders.length);
  });
});
