import { kvGet, kvSet } from '@/lib/kv';

/**
 * Whether challenge-day reminders ring (on by default once a challenge is started; switchable on the challenge
 * screen). Kept on this phone only: each partner chooses their own reminders.
 */
const KEY = 'connect:challenge-reminders';
const listeners = new Set<() => void>();

export function challengeRemindersOn(): boolean {
  return kvGet(KEY) !== '0';
}

export function setChallengeRemindersOn(on: boolean): void {
  kvSet(KEY, on ? '1' : '0');
  for (const listener of listeners) listener();
}

export function subscribeChallengeReminders(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
