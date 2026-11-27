import { useEffect, useSyncExternalStore } from 'react';

import { useMyMemberId } from '@/features/couple';
import { replaceScheduled, scheduleDaily } from '@/lib/notifications';
import { useAppSelector } from '@/store/hooks';
import { selectQuestionReminder } from '@/store/settings-slice';

import { challengeById } from '../content/challenges';
import { useChallengeData, useToday } from '../hooks/use-connect';
import { challengeRemindersOn, subscribeChallengeReminders } from '../lib/reminder-pref';
import { challengeReminders } from '../lib/reminders';
import { CONNECT_ROUTES } from '../lib/routes';
import { CONNECT_STRINGS } from '../strings';

export const QUESTION_REMINDER_ID = 'question:daily';

/**
 * Background runner (renders nothing; the lead mounts it once): the daily-question nudge at the time chosen in
 * settings (`question:` prefix; none until a time is chosen) and a reminder for each remaining day of active
 * challenges (`challenge:` prefix), rescheduled whenever the data or the choice changes.
 */
export function ConnectReminders() {
  const time = useAppSelector(selectQuestionReminder);
  const me = useMyMemberId();
  const today = useToday();
  const { runs, days, isPending } = useChallengeData();
  const challengesOn = useSyncExternalStore(subscribeChallengeReminders, challengeRemindersOn);

  useEffect(() => {
    const strings = CONNECT_STRINGS.reminders;
    void scheduleDaily(QUESTION_REMINDER_ID, time, strings.questionTitle, strings.questionBody, CONNECT_ROUTES.question() as string).catch(() => undefined);
  }, [time]);

  const inputs = runs.flatMap((run) => {
    const challenge = challengeById(run.challenge_id);
    return challenge ? [{ run, length: challenge.days.length, title: CONNECT_STRINGS.reminders.challengeTitle(challenge.title), promptFor: (day: number) => challenge.days[day - 1] ?? '' }] : [];
  });
  const items = isPending || !challengesOn ? [] : challengeReminders(inputs, days, me, new Date());
  // Rescheduling cancels and re-adds every challenge reminder; only do it when the set really changed.
  const signature = isPending ? null : `${today}|${items.map((item) => `${item.id}@${item.at.getTime()}`).join(',')}`;

  useEffect(() => {
    if (signature === null) return;
    void replaceScheduled('challenge:', items).catch(() => undefined);
    // `items` is derived from the same data as `signature`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return null;
}
