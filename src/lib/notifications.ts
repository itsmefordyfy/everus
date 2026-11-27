import * as Notifications from 'expo-notifications';

/**
 * Local notifications, shared by every feature. Each feature owns an id prefix (`milestone:`, `question:`,
 * `capsule:`, `note:`, `challenge:`) and reschedules its whole set with `replaceScheduled(prefix, items)`, so nothing
 * stale stays scheduled after an edit or a delete. Meaningful over noisy: features schedule only what the owner
 * switched on.
 */

export type LocalReminder = { id: string; at: Date; title: string; body: string; url?: string };

Notifications.setNotificationHandler({
  // A heart-lamp push is a live touch: with the app open on another screen it still sounds (and buzzes), as it would closed.
  handleNotification: async (notification) => {
    const event = (notification.request.content.data as { event?: unknown } | null | undefined)?.event;
    return { shouldShowBanner: true, shouldShowList: true, shouldPlaySound: event === 'lamp', shouldSetBadge: false };
  },
});

/** Whether notifications are allowed; asks only when `ask` is true and the owner was never asked. */
export async function notificationsAllowed(ask = false): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!ask || !current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Replaces every scheduled notification whose id starts with `prefix` by `items` (past times are skipped). */
export async function replaceScheduled(prefix: string, items: readonly LocalReminder[]): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter((n) => n.identifier.startsWith(prefix)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (!(await notificationsAllowed())) return;
  const now = Date.now();
  for (const item of items) {
    if (item.at.getTime() <= now) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: item.id.startsWith(prefix) ? item.id : `${prefix}${item.id}`,
      content: { title: item.title, body: item.body, data: item.url ? { url: item.url } : {} },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.at },
    });
  }
}

/** A daily repeating reminder at HH:mm under one fixed id (null time cancels it). */
export async function scheduleDaily(id: string, time: string | null, title: string, body: string, url?: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
  if (!time || !(await notificationsAllowed())) return;
  const [hour, minute] = time.split(':').map(Number);
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title, body, data: url ? { url } : {} },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  });
}

/** A notification shown right away (a budget passing its limit), under one id so the same one never stacks. Quiet without permission. */
export async function notifyNow(id: string, title: string, body: string, url?: string): Promise<boolean> {
  if (!(await notificationsAllowed())) return false;
  await Notifications.scheduleNotificationAsync({ identifier: id, content: { title, body, data: url ? { url } : {} }, trigger: null });
  return true;
}
