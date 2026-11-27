import { noteMilestone } from '@/features/review';

import { answersOfKind } from '../api/connect-api';
import { streakWeekKey } from './streak';

/**
 * After the day's question is answered: a week or more of answers in a row is a rare, lovely thing (the rating question's
 * "answer_streak_week" accomplishment, counted once per streak and full week). Reads this phone's own answers; never throws.
 */
export async function noteStreakWeek(me: string, today: string, together: boolean): Promise<void> {
  try {
    const key = streakWeekKey(await answersOfKind('daily'), me, today, together);
    if (key) noteMilestone('answer_streak_week', key);
  } catch {
    // Only a missed accomplishment; the answer itself is saved.
  }
}
