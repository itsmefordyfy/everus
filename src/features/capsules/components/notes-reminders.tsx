import { useEffect, useRef } from 'react';

import { queryKeys } from '@/db/query-keys';
import { liveRows } from '@/db/read';
import { useDbQuery } from '@/db/use-db-query';
import { replaceScheduled } from '@/lib/notifications';

import { CAPSULE_PREFIX, buildCapsuleReminders, remindersKey } from '../lib/reminders';
import { CAPSULE_STRINGS } from '../strings';

/**
 * Task 8's reminder runner (mount once; renders nothing): a local notification on the morning each time capsule this
 * phone knows opens ("Your time capsule opens today"). Rescheduled from the data whenever it changes (a new capsule, a
 * changed day, a removal, a sync); only when the schedule really differs, so syncing doesn't churn notifications.
 * Notes schedule nothing here: a partner's scheduled note is hidden from this phone until it's due, so arrivals are
 * the server's push to send, and telling a sender their own note went out is noise.
 */
export function NotesReminders() {
  const capsules = useDbQuery(queryKeys.table('capsules', 'reminders'), (db) => liveRows('capsules', { where: "kind = 'capsule' AND unlock_at IS NOT NULL" }, db));
  const last = useRef<string | null>(null);
  const reminders = capsules.data ? buildCapsuleReminders(capsules.data, new Date(), { title: CAPSULE_STRINGS.reminder.title, body: CAPSULE_STRINGS.reminder.body }) : null;
  const key = reminders ? remindersKey(reminders) : null;

  useEffect(() => {
    if (!reminders || key === null || key === last.current) return;
    last.current = key;
    replaceScheduled(CAPSULE_PREFIX, reminders).catch(() => {
      // Notifications are a nicety: the capsule still opens on its day in the app. Try again on the next change.
      last.current = null;
    });
  }, [key, reminders]);

  return null;
}
