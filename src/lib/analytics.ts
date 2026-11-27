import * as Application from 'expo-application';
import { getLocales } from 'expo-localization';
import PostHog from 'posthog-react-native';
import { Platform } from 'react-native';

import { ANALYTICS_APP, POSTHOG_HOST, POSTHOG_KEY } from '@/constants/analytics';
import { isStoreBuild } from '@/constants/monitoring';
import { kvGetJson, kvSetJson } from '@/lib/kv';

import { analyticsAllowed, analyticsEnvironment, isActivityEvent } from './analytics-policy';

/**
 * Every event the app sends, with its properties. Properties say what kind of thing happened
 * (a note's kind, how many photos, how a request ended), never what the couple entered: no
 * names, partner names, messages, journal or note text, answers, dates of personal events,
 * amounts, photos, places or chat text leave the phone this way. EverUs is a relationship app:
 * nothing about the relationship's content is ever an event property.
 */
export type AnalyticsEvents = {
  /** Skip on the welcome pages, with the page (1-based) it was tapped on. */
  welcome_skipped: { slide: number };
  /** The notification question at the end of onboarding. */
  onboarding_reminders: { choice: 'allowed' | 'denied' | 'not_now' };
  /** The first welcome page showed, once per install (the top of the onboarding funnel). */
  onboarding_started: undefined;
  /** Onboarding finished ("Start" on the last page); `linked` is whether a partner was already connected. */
  onboarding_completed: { linked: boolean };
  /** A partner connected through a code or QR; `reconnected` is a couple that had been linked before. */
  partner_linked: { reconnected: boolean };
  partner_unlinked: undefined;
  /** "Delete everything" finished (EverUs has no accounts: this is its delete-my-data). */
  account_deleted: undefined;
  memory_added: { photo_count: number; video_count: number; shared: boolean; from_plan: boolean };
  /** The memory map opened (Pro); only how many memories were pinned, never where. */
  memory_map_viewed: { pin_count_bucket: 'none' | '1-5' | '6-20' | '21+' };
  /** The Year in Love recap opened (Pro); only whether the chosen year had anything in it. */
  year_recap_viewed: { year_has_data: boolean };
  /** The recap was shared: as a one-page card or as a PDF. */
  year_recap_shared: { kind: 'card' | 'pdf' };
  /** A visit saved in the Visit planner (Pro) for the first time; booleans only, never the places, notes, flight text or amount. */
  visit_plan_added: { booked: boolean; has_flight_notes: boolean; has_cost: boolean };
  note_sent: { kind: string; scheduled: boolean; with_media: boolean };
  pulse_sent: undefined;
  /** A Pro lamp style picked on the heart lamp: only which part (the bulb colour or the heartbeat rhythm), never which one. */
  lamp_style_changed: { kind: 'colour' | 'rhythm' };
  /** A love note sent with a Pro envelope style (seal colour, monogram, paper): only which parts were styled, never the letters or colours. */
  envelope_style_set: { seal: boolean; monogram: boolean; paper: boolean };
  /** An answer saved in Connect: the daily question, This or That, a quiz or a check-in. */
  answer_saved: { kind: string };
  challenge_started: undefined;
  challenge_day_marked: { completed: boolean };
  plan_created: { kind: string; has_date: boolean };
  date_idea_saved: undefined;
  milestone_added: { with_photo: boolean; shared: boolean };
  /** A budget entry; `category` is one of the app's own kinds, never an amount or a note. */
  expense_added: { category: string };
  open_when_sealed: { item_count: number };
  capsule_sealed: { item_count: number };
  journal_entry_saved: { kind: string };
  /** A question put to Evy (the AI companion); the text is never sent. */
  evy_question_asked: { mode: string };
  evy_error: { mode: string; error_code: string };
  paywall_viewed: { reason: string };
  purchase_started: { package_type: string };
  purchase_completed: { package_type: string };
  purchase_cancelled: { package_type: string };
  purchase_pending: { package_type: string };
  purchase_failed: { package_type: string };
  purchases_restored: { found: boolean };
  /**
   * The in-app rating question (features/review; the rules are the playbook's docs/RATING.md). Only fixed names and
   * counts: never anything the couple typed, wrote or named. `milestone_name` is one of the app's own accomplishment names
   * (`memory_saved`...) or `count_<n>`.
   */
  rating_trigger_detected: { trigger_name: string; milestone_name: string; strong: boolean };
  rating_prompt_eligible: { trigger_name: string; milestone_name: string; accomplishments: number; sessions: number };
  rating_prompt_shown: { trigger_name: string; milestone_name: string; prompt_number: number };
  rating_prompt_dismissed: { trigger_name: string; milestone_name: string; how: 'closed' | 'not_now' };
  rating_positive_response: { trigger_name: string; milestone_name: string };
  /** The store's own review sheet was asked for. Neither store says whether it showed or whether a review was written: this is not a review count. */
  native_review_requested: { trigger_name: string; milestone_name: string; outcome: 'requested' | 'unavailable' | 'error' };
  /** "It's okay" / "Not really" with a fixed reason id; `with_note` means the mail app was opened, never what was written. */
  rating_feedback_submitted: { trigger_name: string; milestone_name: string; sentiment: 'okay' | 'not_really'; reason: string; with_note: boolean };
  rating_cooldown_applied: { trigger_name: string; milestone_name: string; outcome: string; days?: number };
};

type AnalyticsEvent = keyof AnalyticsEvents;

/**
 * Events that aren't someone doing product work, so they never count toward "active users" (`is_activity` is false).
 * Memories, notes, answers, plans, the journal, capsules, asking Evy and finishing onboarding are activity.
 */
export const PASSIVE_EVENTS: ReadonlySet<string> = new Set<AnalyticsEvent>([
  'welcome_skipped',
  'onboarding_started',
  'onboarding_reminders',
  'partner_unlinked',
  'account_deleted',
  'evy_error',
  'paywall_viewed',
  'purchase_started',
  'purchase_completed',
  'purchase_cancelled',
  'purchase_pending',
  'purchase_failed',
  'purchases_restored',
  // The app asking, not the couple using it.
  'rating_trigger_detected',
  'rating_prompt_eligible',
  'rating_prompt_shown',
  'rating_prompt_dismissed',
  'rating_positive_response',
  'native_review_requested',
  'rating_feedback_submitted',
  'rating_cooldown_applied',
]);

/** The phone's region (never GPS). */
function phoneRegion(): string | null {
  try {
    return getLocales()[0]?.regionCode ?? null;
  } catch {
    return null;
  }
}

/**
 * Whether analytics may be sent at all: decided once per launch by the phone's region (off in the EU, EEA, UK and
 * Switzerland, on elsewhere; `lib/analytics-policy.ts`). There is no setting and no choice.
 */
export const allowed = analyticsAllowed(phoneRegion());

/**
 * The client, or null when no project token was built in (analytics off). Created at module scope:
 * posthog-react-native only reads its optional Expo modules lazily and guards them, so nothing native is
 * touched unguarded here (the release export loads this file on react-native-web in Node).
 */
export const posthog = POSTHOG_KEY
  ? new PostHog(POSTHOG_KEY, {
      host: POSTHOG_HOST,
      // Release builds only, as with Sentry: development sessions never reach the numbers.
      disabled: __DEV__,
      // Off from the start in the regions above, so not even the install and open events leave.
      defaultOptIn: allowed,
      // Application Installed, Updated, Opened and Backgrounded, for retention and session counts.
      captureAppLifecycleEvents: true,
      // EverUs doesn't use feature flags or surveys: no extra requests at launch.
      preloadFeatureFlags: false,
      disableSurveys: true,
      // No session replay: the app holds a couple's private memories, notes and photos.
      // The SDK's own lifecycle and screen events don't go through `track()`: drop them too when not allowed.
      before_send: (event) => (allowed ? event : null),
    })
  : null;

/** What the phone's own context adds to every event, plus what `setAnalyticsContext` last set (plan, linked, demo). */
const context: Record<string, string | boolean> = {};

function registerSuperProperties(): void {
  void posthog?.register({
    // Several apps share one PostHog project: tag every event with this one's name.
    app: ANALYTICS_APP,
    app_id: Application.applicationId ?? 'unknown',
    platform: Platform.OS,
    app_version: Application.nativeApplicationVersion ?? 'unknown',
    environment: analyticsEnvironment(isStoreBuild()),
    ...context,
  });
}

/**
 * The SDK's opt state follows the region rule: opted out where analytics aren't allowed, opted in elsewhere. The SDK
 * persists the state, so a build that once saved an opt-out (the old switch, never released) is put back in.
 */
function applyOptState(): void {
  if (!posthog) return;
  if (!allowed) void posthog.optOut();
  else if (posthog.optedOut) void posthog.optIn();
}

registerSuperProperties();
applyOptState();

/** Sets event properties that change while the app runs (the plan, whether a partner is connected, Demo mode). */
export function setAnalyticsContext(next: Record<string, string | boolean>): void {
  Object.assign(context, next);
  void posthog?.register(next);
}

/**
 * Clears PostHog's identity. `reset()` also clears the opt-out state and every registered property, so this puts both
 * back (the opt state and the super properties). EverUs identifies nobody and nothing calls it today; use it instead of `posthog.reset()` if that ever changes.
 */
export function resetAnalytics(): void {
  posthog?.reset();
  registerSuperProperties();
  applyOptState();
  for (const listener of identityListeners) listener();
}

const identityListeners = new Set<() => void>();

/** Called after `resetAnalytics()` gave PostHog a new anonymous id (RevenueCat's attribute must follow). Returns an unsubscribe. */
export function onAnalyticsIdentityChange(listener: () => void): () => void {
  identityListeners.add(listener);
  return () => {
    identityListeners.delete(listener);
  };
}

const PERSON_KEY = 'analytics:person:v1';

/**
 * Person properties (`$set` and `$set_once`, not event properties): the platform, app version and plan, and which app
 * and day this person was first seen. Sent when something differs from what this phone last sent, so normally once on
 * the first launch after an install or update, and again when the plan changes; the SDK sends one `$set` event for it.
 * Nothing about the partner, the couple or anything typed.
 */
export function syncPersonProperties(plan: string | null): void {
  if (!posthog || __DEV__ || !allowed || !plan) return;
  const next = { platform: Platform.OS as string, app_version: Application.nativeApplicationVersion ?? 'unknown', plan };
  const sent = kvGetJson<Record<string, string> | null>(PERSON_KEY, null);
  if (sent && sent.platform === next.platform && sent.app_version === next.app_version && sent.plan === next.plan) return;
  const today = new Date();
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  // No feature flags are used, so don't reload them for this.
  posthog.setPersonProperties(next, { first_app: ANALYTICS_APP, first_seen_date: day }, false);
  try {
    kvSetJson(PERSON_KEY, next);
  } catch {
    // Sent again next launch at worst.
  }
}

/** The PostHog distinct id (an anonymous id made on this phone), or null. For RevenueCat's attribute, never an event property. */
export function analyticsDistinctId(): string | null {
  try {
    return posthog && allowed ? posthog.getDistinctId() : null;
  } catch {
    return null;
  }
}

/** Sends an event. In development it's printed instead, so new events can be checked in the console. */
export function track<E extends AnalyticsEvent>(
  event: E,
  ...[properties]: AnalyticsEvents[E] extends undefined ? [] : [AnalyticsEvents[E]]
): void {
  if (__DEV__) {
    console.log('[analytics]', event, properties ?? '');
    return;
  }
  if (!allowed) return;
  posthog?.capture(event, { ...properties, is_activity: isActivityEvent(event, PASSIVE_EVENTS) });
}
