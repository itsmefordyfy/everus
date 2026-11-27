import type { PushPrefKey } from './events';
import { encodePushValue } from './push-value';

/**
 * Keeping this phone's push registration on the server (`everus_set_push_token`) in step with what the owner
 * chose: a token only while linked and notifications are allowed, carrying the partner events switched off
 * (see push-value.ts), nothing when every event is off or notifications aren't allowed. Each distinct
 * registration is sent once, and again at most once a day (in case the server lost it, e.g. after a
 * reconnect cleared it). Pure flow; the runner gives it the real permission, token and server calls.
 */

export type PushRegistrationResult = 'registered' | 'cleared' | 'unchanged' | 'skipped' | 'unavailable';

export type RegisterPushDeps = {
  /** Whether notifications are allowed (never asks). */
  allowed: () => Promise<boolean>;
  /** The EAS project id the Expo token needs; null when the app config has none. */
  projectId: () => string | null;
  expoToken: (projectId: string) => Promise<string>;
  userId: () => Promise<string | null>;
  save: (value: string | null) => Promise<void>;
  readLast: () => string | null;
  writeLast: (value: string) => void;
  now: () => number;
};

export type PushRegistrationInput = { linked: boolean; coupleId: string | null; prefs: Readonly<Record<PushPrefKey, boolean>> };

const DAY_MS = 86_400_000;

type Last = { key: string; at: number };

function parseLast(raw: string | null): Last | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Last>;
    return typeof value.key === 'string' && typeof value.at === 'number' ? { key: value.key, at: value.at } : null;
  } catch {
    return null;
  }
}

export async function registerPush(input: PushRegistrationInput, deps: RegisterPushDeps): Promise<PushRegistrationResult> {
  // Solo, there's no member row to hold a token (and no partner to push).
  if (!input.linked || !input.coupleId) return 'skipped';
  try {
    const userId = await deps.userId();
    if (!userId) return 'skipped';
    let value: string | null = null;
    if (await deps.allowed()) {
      const projectId = deps.projectId();
      // No EAS project yet: Expo can't make a token. Quietly nothing (the owner's step, see the report).
      if (!projectId) return 'unavailable';
      value = encodePushValue(await deps.expoToken(projectId), input.prefs);
    }
    const key = `${userId}|${input.coupleId}|${value ?? ''}`;
    const last = parseLast(deps.readLast());
    const now = deps.now();
    if (last && last.key === key && now - last.at < DAY_MS && now >= last.at) return 'unchanged';
    await deps.save(value);
    deps.writeLast(JSON.stringify({ key, at: now }));
    return value ? 'registered' : 'cleared';
  } catch {
    // Offline, a build without the push entitlement, not a member any more: tried again on the next change or launch.
    return 'unavailable';
  }
}
