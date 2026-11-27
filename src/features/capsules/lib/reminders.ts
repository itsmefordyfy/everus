import type { CapsuleRow } from '@/db/schema';
import type { LocalReminder } from '@/lib/notifications';

/**
 * Local reminders for time capsules (`capsule:` prefix): one on the morning a capsule opens. Notes get none: a note
 * scheduled for the partner is hidden from their phone until it's due (so their phone can't remind them; push will),
 * and reminding the sender that their own note went out is noise. Pure.
 */

export const CAPSULE_PREFIX = 'capsule:';
/** A capsule that opens at night still announces itself at a kind hour. */
export const REMINDER_HOUR = 9;
/** iOS keeps 64 scheduled notifications for the whole app; capsules take at most this many of them. */
export const MAX_CAPSULE_REMINDERS = 20;

export type CapsuleReminderText = { title: string; body: (capsuleTitle: string) => string };

/** When to announce a capsule opening at `unlockAt`: that moment, or 9:00 that day if it opens earlier in the day. */
export function reminderTime(unlockAt: Date): Date {
  const kind = new Date(unlockAt.getFullYear(), unlockAt.getMonth(), unlockAt.getDate(), REMINDER_HOUR, 0, 0, 0);
  return unlockAt.getTime() < kind.getTime() ? kind : unlockAt;
}

export function buildCapsuleReminders(capsules: readonly Pick<CapsuleRow, 'id' | 'kind' | 'title' | 'unlock_at' | 'deleted_at'>[], now: Date, text: CapsuleReminderText): LocalReminder[] {
  const reminders: LocalReminder[] = [];
  for (const capsule of capsules) {
    if (capsule.kind !== 'capsule' || capsule.deleted_at !== null || !capsule.unlock_at) continue;
    const unlock = Date.parse(capsule.unlock_at);
    if (!Number.isFinite(unlock)) continue;
    const at = reminderTime(new Date(unlock));
    if (at.getTime() <= now.getTime()) continue;
    reminders.push({ id: `${CAPSULE_PREFIX}${capsule.id}`, at, title: text.title, body: text.body(capsule.title), url: `/capsules/${capsule.id}` });
  }
  return reminders.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_CAPSULE_REMINDERS);
}

/** A stable summary of what would be scheduled, so the runner reschedules only when it changes. */
export function remindersKey(reminders: readonly LocalReminder[]): string {
  return reminders.map((reminder) => `${reminder.id}@${reminder.at.toISOString()}|${reminder.body}`).join(',');
}
