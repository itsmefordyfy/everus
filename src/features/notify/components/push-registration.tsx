import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useCouple } from '@/features/couple';
import { kvGet, kvSet } from '@/lib/kv';
import { notificationsAllowed } from '@/lib/notifications';
import { currentUserId, supabase } from '@/lib/supabase';
import { useAppSelector } from '@/store/hooks';
import { selectPushPrefs } from '@/store/settings-slice';

import { isAppPath } from '../lib/events';
import { registerPush, type PushRegistrationInput, type RegisterPushDeps } from '../lib/register-push';

export type PushRegistrationProps = Record<string, never>;

const LAST_KEY = 'notify:registration';
/** The latest registration outcome on this phone, read by Settings → Reminders and alerts to say whether partner alerts can arrive. */
export const PUSH_STATUS_KEY = 'notify:status';

/** The device token behind the last Expo token made (per app run): the token listener's echo guard. */
let lastDevice: string | null = null;
let running: Promise<unknown> = Promise.resolve();

const deviceKey = (token: { type: string; data: unknown }) => `${token.type}:${typeof token.data === 'string' ? token.data : JSON.stringify(token.data)}`;

function easProjectId(): string | null {
  const fromConfig = (Constants.expoConfig?.extra as { eas?: { projectId?: unknown } } | undefined)?.eas?.projectId;
  const id = typeof fromConfig === 'string' ? fromConfig : Constants.easConfig?.projectId;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

/** What this phone's last registration said: 'registered' (alerts can arrive), 'cleared' (notifications off), 'unavailable' (it couldn't register), or null (not tried, or not connected). */
export function pushStatus(): string | null {
  return kvGet(PUSH_STATUS_KEY);
}

const deps: RegisterPushDeps = {
  allowed: () => notificationsAllowed(false),
  projectId: easProjectId,
  expoToken: async (projectId) => {
    // The device token first, so the Expo token is made from it without registering with APNs twice.
    const device = await Notifications.getDevicePushTokenAsync();
    lastDevice = deviceKey(device);
    return (await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken: device })).data;
  },
  userId: currentUserId,
  save: async (value) => {
    if (!supabase) throw new Error('not_configured');
    const { error } = await supabase.rpc('everus_set_push_token', { p_token: value });
    if (error) throw new Error(error.message);
  },
  readLast: () => kvGet(LAST_KEY),
  writeLast: (value) => kvSet(LAST_KEY, value),
  now: () => Date.now(),
};

/** One registration at a time, in order. */
function register(input: PushRegistrationInput): void {
  running = running.then(() => registerPush(input, deps)).then((result) => {
    if (result !== 'unchanged') kvSet(PUSH_STATUS_KEY, result);
    if (__DEV__ && result !== 'unchanged' && result !== 'skipped') console.log(`[notify] push ${result}`);
  });
}

const handled = new Set<string>();

/** Opens a tapped notification's link (partner pushes and every feature's local reminders carry `data.url`). */
function openResponse(response: Notifications.NotificationResponse): void {
  const id = response.notification.request.identifier;
  if (handled.has(id)) return;
  handled.add(id);
  const data = response.notification.request.content.data as { url?: unknown } | null | undefined;
  const url = data?.url;
  if (!isAppPath(url)) return;
  // After the current frame: on a cold start the navigator mounts in the same pass as this runner.
  setTimeout(() => router.push(url as Href), 0);
}

/**
 * Headless, mounted once at the root (lead): keeps this phone's push registration on the server in step with
 * the couple, the notification permission and the owner's partner-push switches (Us → Notifications), and
 * opens tapped notifications at their link. Asks for nothing: the permission is asked where the reason is
 * clear (onboarding or the reminders screen).
 */
export function PushRegistration(_props: PushRegistrationProps) {
  const { status, coupleId } = useCouple();
  const prefs = useAppSelector(selectPushPrefs);

  useEffect(() => {
    if (process.env.EXPO_OS !== 'ios' && process.env.EXPO_OS !== 'android') return;
    const input = { linked: status === 'linked', coupleId, prefs };
    register(input);
    // A permission changed in Settings is noticed on the way back.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') register(input);
    });
    // Only a device token that really changed counts: asking for it fires this event too (Pawfetti's loop).
    const tokens = Notifications.addPushTokenListener((token) => {
      if (lastDevice !== null && deviceKey(token) !== lastDevice) register(input);
    });
    return () => {
      subscription.remove();
      tokens.remove();
    };
  }, [status, coupleId, prefs]);

  useEffect(() => {
    if (process.env.EXPO_OS !== 'ios' && process.env.EXPO_OS !== 'android') return;
    // A notification tapped while the app was closed is delivered once the app is up.
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) openResponse(response);
    });
    const subscription = Notifications.addNotificationResponseReceivedListener(openResponse);
    return () => subscription.remove();
  }, []);

  return null;
}
