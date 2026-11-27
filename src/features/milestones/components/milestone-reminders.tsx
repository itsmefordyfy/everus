import { useEffect, useRef } from 'react';

import { useCouple, useMyMemberId } from '@/features/couple';
import { useToday } from '@/hooks/use-today';
import { replaceScheduled } from '@/lib/notifications';
import { useAppSelector } from '@/store/hooks';
import { selectHeadsUpDays, selectMonthsaryReminders } from '@/store/settings-slice';

import { useReminderSource } from '../hooks/use-milestones';
import { coupleNames, splitPeople } from '../lib/people';
import { buildMilestoneReminders, MILESTONE_REMINDER_PREFIX } from '../lib/reminders';

/**
 * Keeps this phone's milestone reminders in step with the data (mount once, at the root): the anniversary of the start
 * date, every milestone that asked for a reminder, and the partner's birthday. Rebuilt whenever the data changes (a
 * write here, or a sync from the partner's phone), the day turns over or the app comes back. Renders nothing. Without
 * notification permission `replaceScheduled` clears the set and schedules nothing.
 */
export function MilestoneReminders() {
  const source = useReminderSource();
  const me = useMyMemberId();
  const { partner: linkedPartner } = useCouple();
  // Changes on each return to the app and at midnight: the set is rebuilt then too, so a permission granted meanwhile
  // (elsewhere in the app, or in Settings) takes effect without waiting for a data change.
  const refreshedAt = useToday().getTime();
  const headsUp = useAppSelector(selectHeadsUpDays);
  const monthsary = useAppSelector(selectMonthsaryReminders);
  const scheduled = useRef<string | null>(null);

  useEffect(() => {
    const data = source.data;
    if (!data) return;
    const people = splitPeople(data.people, me, linkedPartner?.memberId);
    const reminders = buildMilestoneReminders(
      {
        startDate: data.profile?.start_date ?? null,
        milestones: data.milestones,
        people: data.people,
        me,
        coupleNames: coupleNames(people.me?.display_name, people.partner?.display_name ?? linkedPartner?.name),
        anniversaryDaysBefore: headsUp,
        birthdayDaysBefore: headsUp,
        milestoneDaysBefore: headsUp,
        monthsary,
      },
      new Date(),
    );
    const signature = `${refreshedAt}|${JSON.stringify(reminders.map((reminder) => [reminder.id, reminder.at.getTime(), reminder.title, reminder.body]))}`;
    if (signature === scheduled.current) return;
    scheduled.current = signature;
    replaceScheduled(MILESTONE_REMINDER_PREFIX, reminders).catch((error: unknown) => {
      // Try again on the next change rather than believing it worked.
      scheduled.current = null;
      console.warn('Milestone reminders could not be scheduled', error);
    });
  }, [source.data, me, linkedPartner?.memberId, linkedPartner?.name, refreshedAt, headsUp, monthsary]);

  return null;
}
