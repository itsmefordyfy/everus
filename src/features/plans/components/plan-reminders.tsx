import { useEffect } from 'react';

import { replaceScheduled } from '@/lib/notifications';
import { useAppSelector } from '@/store/hooks';
import { selectHeadsUpDays } from '@/store/settings-slice';

import { usePlans } from '../hooks/use-plans';
import { buildPlanReminders, PLAN_REMINDER_PREFIX } from '../lib/reminders';
import { PLANS_STRINGS } from '../strings';
import { clockWords } from './plan-look';

/**
 * Keeps the `plan:` reminders in step with the plans (the Settings heads-up, the evening before and two hours before each planned date).
 * Mount once, under the data providers; it draws nothing. Rebuilt whenever the plans change (here or from the
 * partner's phone), so a moved, done or removed date never leaves a stale reminder; React Query keeps the same array
 * when a refetch finds nothing new, so an unrelated write doesn't reschedule. Never asks for permission itself: the
 * plan form and detail ask when a date is first planned.
 */
export function PlanReminders() {
  const { data } = usePlans();
  const headsUp = useAppSelector(selectHeadsUpDays);

  useEffect(() => {
    if (!data) return;
    const reminders = buildPlanReminders(data, new Date(), PLANS_STRINGS.reminders, (at) => clockWords(at.toISOString()), headsUp);
    replaceScheduled(PLAN_REMINDER_PREFIX, reminders).catch((error: unknown) => {
      // Reminders are a nicety: a failure must not break anything, but it shouldn't vanish either.
      console.warn('Plan reminders could not be scheduled', error);
    });
  }, [data, headsUp]);

  return null;
}
