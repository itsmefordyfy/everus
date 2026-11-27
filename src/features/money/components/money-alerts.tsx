import { useEffect } from 'react';

import { useToday } from '@/hooks/use-today';
import { localDay } from '@/lib/dates';
import { kvGetJson, kvSetJson } from '@/lib/kv';
import { notifyNow } from '@/lib/notifications';

import { useMoney } from '../hooks/use-money';
import { pendingAlerts } from '../lib/alerts';

const SENT_KEY = 'money:alerts-sent';
/** How many sent keys are kept (the newest): enough for every budget's recent windows, never growing without end. */
const KEEP = 300;

/**
 * Headless, mounted once at the root: when a budget passes 80% or 100% of its month or trip, this phone says so once
 * (a local notification; the partner's phone does the same from the synced data). What was already said is remembered on
 * this phone, so reopening the app or a sync never repeats it. Asks for nothing: without notification permission nothing shows.
 */
export function MoneyAlerts() {
  const money = useMoney();
  // The window changes at midnight, so a new day is looked at too.
  const today = useToday();
  const data = money.data;

  useEffect(() => {
    if (!data) return;
    const sent = kvGetJson<string[]>(SENT_KEY, []);
    const { alerts, mark } = pendingAlerts(data.budgets, data.entries, localDay(today), Date.now(), new Set(sent));
    if (mark.length === 0) return;
    // Remembered first: a failed notification is not retried into a storm, and two runs never both send it.
    kvSetJson(SENT_KEY, [...sent, ...mark].slice(-KEEP));
    for (const alert of alerts) void notifyNow(`money:alert:${alert.key}`, alert.title, alert.body, alert.url).catch(() => false);
  }, [data, today]);

  return null;
}
