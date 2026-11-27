/**
 * Partner events that may push to the other phone (spec "Notifications"), shared by the app and the server
 * route (`api/couple`), so both read the same names, preference keys and default links. Pure: no React Native,
 * no store.
 */

export const PARTNER_EVENTS = ['answered', 'note', 'pulse', 'memory', 'plan', 'media', 'capsule', 'letter', 'milestone', 'connect', 'money', 'reaction', 'lamp'] as const;
export type PartnerEvent = (typeof PARTNER_EVENTS)[number];

/**
 * The receiver's switch for each event (the same keys as the settings slice's `pushPrefs`; repeated here
 * because the server route can't import the store).
 */
export const PUSH_PREF_KEYS = ['answers', 'notes', 'pulse', 'memories', 'plans'] as const;
export type PushPrefKey = (typeof PUSH_PREF_KEYS)[number];

export const EVENT_PREF: Record<PartnerEvent, PushPrefKey> = {
  answered: 'answers',
  note: 'notes',
  pulse: 'pulse',
  memory: 'memories',
  plan: 'plans',
  // Everything else the partner can be sent rides on the nearest existing switch (Us → Notifications keeps five).
  media: 'memories',
  capsule: 'memories',
  letter: 'notes',
  milestone: 'memories',
  connect: 'answers',
  money: 'plans',
  reaction: 'notes',
  // The heart lamp rides on the pulse switch: it is the same "thinking of you", felt live.
  lamp: 'pulse',
};

/**
 * Events that only matter for a moment (the heart lamp: "touching your lamp right now"): sent as urgent pushes that
 * Apple and Google drop after `LIVE_PUSH_TTL_S` instead of delivering them hours later to a phone that was off.
 */
export const LIVE_EVENTS: readonly PartnerEvent[] = ['lamp'];
export const LIVE_PUSH_TTL_S = 120;
export const isLiveEvent = (event: PartnerEvent) => LIVE_EVENTS.includes(event);

/** Where a tap on the push opens when the sender gave no more precise link. */
export const DEFAULT_EVENT_URL: Record<PartnerEvent, string> = {
  answered: '/connect/question',
  note: '/notes',
  pulse: '/notes',
  memory: '/story',
  plan: '/plans',
  media: '/story',
  capsule: '/capsules',
  letter: '/open-when',
  milestone: '/milestones',
  connect: '/connect',
  money: '/money',
  reaction: '/notes',
  lamp: '/lamp',
};

/**
 * Everything sent to the partner notifies them (owner, 2026-11-23: "should always notify"). The window only swallows an
 * accidental double send (a double tap, a retried request), never a second note a minute later.
 */
export const PUSH_THROTTLE_MS = 5 * 1000;

/**
 * A heart (Thinking of you, or a touch on the heart lamp) is sent one at a time: the same ten minutes as the phone's own
 * rule (`PULSE_COOLDOWN_MS` in notes), enforced again on the server so no other build can bombard the partner. Other
 * events only swallow an accidental double send. `lamp` is the heart lamp's own event in builds before 2026-11-24.
 */
export const HEART_WINDOW_MS = 10 * 60 * 1000;
export const pushWindowMs = (event: PartnerEvent): number => (event === 'pulse' || event === 'lamp' ? HEART_WINDOW_MS : PUSH_THROTTLE_MS);


export function isPartnerEvent(value: unknown): value is PartnerEvent {
  return typeof value === 'string' && (PARTNER_EVENTS as readonly string[]).includes(value);
}

export function isPushPrefKey(value: unknown): value is PushPrefKey {
  return typeof value === 'string' && (PUSH_PREF_KEYS as readonly string[]).includes(value);
}

const APP_PATH = /^\/(?!\/)[A-Za-z0-9/_\-?=&.%()[\]]{0,199}$/;

/**
 * A link inside the app (`/memory/abc`), never a full URL or `//host`: a push's link is opened by the
 * receiver's app, so the sender can't point it anywhere else.
 */
export function isAppPath(value: unknown): value is string {
  return typeof value === 'string' && APP_PATH.test(value) && !value.includes('..');
}
