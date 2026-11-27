import { expect, test } from '@jest/globals';

import { buildCapsuleReminders, remindersKey, reminderTime } from './reminders';

const NOW = new Date(2026, 10, 22, 12, 0);
const text = { title: 'Your time capsule opens today', body: (title: string) => `“${title}” is ready to open.` };
const capsule = (id: string, unlock: Date | null, extra: { kind?: 'capsule' | 'open_when'; deleted_at?: string | null } = {}) => ({
  id,
  kind: extra.kind ?? ('capsule' as const),
  title: `Capsule ${id}`,
  unlock_at: unlock ? unlock.toISOString() : null,
  deleted_at: extra.deleted_at ?? null,
});

test('a capsule opening at midnight is announced at 9:00 that day; a later time at that time', () => {
  expect(reminderTime(new Date(2027, 1, 14, 0, 0))).toEqual(new Date(2027, 1, 14, 9, 0));
  expect(reminderTime(new Date(2027, 1, 14, 18, 30))).toEqual(new Date(2027, 1, 14, 18, 30));
});

test('one reminder per future capsule, soonest first, with its link', () => {
  const reminders = buildCapsuleReminders([capsule('b', new Date(2027, 5, 1)), capsule('a', new Date(2026, 11, 25))], NOW, text);
  expect(reminders.map((r) => r.id)).toEqual(['capsule:a', 'capsule:b']);
  expect(reminders[0]).toMatchObject({ title: text.title, body: '“Capsule a” is ready to open.', url: '/capsules/a', at: new Date(2026, 11, 25, 9, 0) });
});

test('skips opened, deleted and Open-When rows, and a reminder time already past', () => {
  const reminders = buildCapsuleReminders(
    [
      capsule('past', new Date(2026, 0, 1)),
      capsule('today-early', new Date(2026, 10, 22, 0, 0)),
      capsule('gone', new Date(2027, 0, 1), { deleted_at: NOW.toISOString() }),
      capsule('letter', null, { kind: 'open_when' }),
    ],
    NOW,
    text,
  );
  expect(reminders).toEqual([]);
});

test('remindersKey changes only when the schedule does', () => {
  const a = buildCapsuleReminders([capsule('a', new Date(2027, 0, 1))], NOW, text);
  const b = buildCapsuleReminders([capsule('a', new Date(2027, 0, 1))], NOW, text);
  const c = buildCapsuleReminders([capsule('a', new Date(2027, 0, 2))], NOW, text);
  expect(remindersKey(a)).toBe(remindersKey(b));
  expect(remindersKey(a)).not.toBe(remindersKey(c));
});
