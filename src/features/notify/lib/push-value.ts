import { isPushPrefKey, PUSH_PREF_KEYS, type PushPrefKey } from './events';

/**
 * What a phone stores in `everus_members.push_token` (`everus_set_push_token`): its Expo push token, plus the
 * partner events it switched off, as `<token>|off=pulse,plans`. The receiver's preferences live on the
 * receiver's phone (settings `pushPrefs`), and the sender's phone never learns them; storing them with the
 * token lets the server route skip a push the receiver turned off without any new column or table. A phone
 * with every event off stores nothing (null), so nothing can reach it.
 *
 * Shared by the app (writes it) and the server route (reads it).
 */

const OFF = '|off=';

/** Expo's push tokens look like `ExponentPushToken[…]`; anything else is never stored or sent to. */
export function isExpoPushToken(value: string): boolean {
  return /^Expo(nent)?PushToken\[[A-Za-z0-9_\-:.]{5,180}\]$/.test(value);
}

/** The stored value for this token and these switches; null when every event is off (or the token is malformed). */
export function encodePushValue(token: string, prefs: Readonly<Record<PushPrefKey, boolean>>): string | null {
  if (!isExpoPushToken(token)) return null;
  const off = PUSH_PREF_KEYS.filter((key) => prefs[key] === false);
  if (off.length === PUSH_PREF_KEYS.length) return null;
  return off.length === 0 ? token : `${token}${OFF}${off.join(',')}`;
}

export type PushTarget = { token: string; off: ReadonlySet<PushPrefKey> };

/** The token and switched-off events from a stored value; null when there's no usable token. Unknown keys are ignored. */
export function decodePushValue(value: string | null | undefined): PushTarget | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  const at = value.indexOf(OFF);
  const token = at === -1 ? value : value.slice(0, at);
  if (!isExpoPushToken(token)) return null;
  const off = new Set<PushPrefKey>();
  if (at !== -1) {
    for (const key of value.slice(at + OFF.length).split(',')) if (isPushPrefKey(key)) off.add(key);
  }
  return { token, off };
}
