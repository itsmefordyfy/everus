/**
 * Server-only: sends notifications through Expo's push service (no APNs or FCM code here; Expo holds the
 * app's credentials on expo.dev). Optional EXPO_ACCESS_TOKEN turns on Expo's enhanced push security.
 *
 * Expo answers 200 even when a message failed: each message gets a ticket, `ok` or `error` with a reason.
 * Every send is logged (`everus_push`) with the outcome and reason, never the token. A token Expo says can no
 * longer receive (`DeviceNotRegistered`: the app was deleted) is reported as `gone`, so the caller forgets it.
 */

import { isExpoPushToken } from '@/features/notify/lib/push-value';

const EXPO_PUSH = 'https://exp.host/--/api/v2/push/send';

/** `live`: urgent and short-lived (the heart lamp): high priority, dropped by the push service after `ttl` seconds. */
export type ExpoPush = { to: string; title: string; body: string; data?: Record<string, string>; kind: string; live?: { ttl: number } };

export type PushOutcome = 'sent' | 'gone' | 'failed' | 'invalid';

type Ticket = { status?: unknown; details?: { error?: unknown } | null };

/** Sends one push. Never throws. */
export async function sendExpoPush(message: ExpoPush): Promise<PushOutcome> {
  if (!isExpoPushToken(message.to)) return 'invalid';
  let outcome: PushOutcome = 'failed';
  let reason = '';
  try {
    const response = await fetch(EXPO_PUSH, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        ...(process.env.EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
      },
      body: JSON.stringify([{ to: message.to, sound: 'default', title: message.title, body: message.body, data: message.data ?? {}, ...(message.live ? { priority: 'high', ttl: message.live.ttl } : {}) }]),
      signal: AbortSignal.timeout(8000),
    });
    const answer = (await response.json().catch(() => null)) as { data?: unknown } | null;
    if (!response.ok) throw new Error(`expo_${response.status}`);
    const ticket = (Array.isArray(answer?.data) ? answer.data[0] : null) as Ticket | null;
    if (ticket?.status === 'ok') {
      outcome = 'sent';
    } else {
      reason = typeof ticket?.details?.error === 'string' ? ticket.details.error : 'no_ticket';
      outcome = reason === 'DeviceNotRegistered' ? 'gone' : 'failed';
    }
  } catch (error) {
    reason = error instanceof Error ? error.message : String(error);
  }
  (outcome === 'sent' ? console.log : console.error)(JSON.stringify({ event: 'everus_push', kind: message.kind, outcome, reason: reason || undefined }));
  return outcome;
}
