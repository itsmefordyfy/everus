# EverUs usage analytics (PostHog)

Phase 2, 2026-11-24; consent switch removed 2026-11-25 (region rule only). **Nothing has been released or sent**: the code only runs in a release build with `EXPO_PUBLIC_POSTHOG_KEY`
built in. All of the owner's apps share one PostHog project and one token; every event carries `app: 'everus'`.

## How it is wired

| Piece | File |
|---|---|
| Shared policy (copied verbatim from the playbook's `templates/analytics/analytics-policy.ts`): region rule (`analyticsAllowed`), environment, activity flag | `src/lib/analytics-policy.ts` (+ `.test.ts`) |
| Client, typed `track()`, `PASSIVE_EVENTS`, region gate, super properties, person properties, `resetAnalytics()` | `src/lib/analytics.ts` |
| Key, host, `ANALYTICS_APP` | `src/constants/analytics.ts` |
| Headless root component: registers plan / linked / demo, person properties, RevenueCat bridge, screen views | `src/features/analytics/components/analytics-sync.tsx` |
| RevenueCat attribute | `setAnalyticsId` on `PurchasesService` (`features/subscription/api/revenuecat.ts`), called through `setPurchasesAnalyticsId` |

Without the key `posthog` is null and everything is a no-op. `disabled: __DEV__`: development builds never send (`track()` prints
to the console instead). No session replay (private memories, notes, photos), no PostHog error tracking (crashes stay with Sentry),
no feature flags or surveys, no autocapture.

## Region rule (no setting, no switch)

Owner's decision, 2026-11-25, the same in all six apps: there is **no "Share usage data" setting, no banner and no Settings row**. Analytics turn off
automatically by the phone's region and are on everywhere else.

- `analyticsAllowed(regionCode)` (`src/lib/analytics-policy.ts`, the playbook's shared file): **false** for the EU, EEA, UK and Switzerland, **true** for every other region and for an unknown one. The region is the phone's own (`expo-localization` `getLocales()[0]?.regionCode`, never GPS), read once per launch (`allowed` in `src/lib/analytics.ts`).
- Where it is on, analytics are covered only by the privacy policy and the store privacy answers (no in-app choice).
- The client is created with `defaultOptIn: allowed`, and `optOut()` is called at startup when not allowed (an `optIn()` when the SDK had saved an opt-out and the region allows it, e.g. a TestFlight build with the old, never released switch). A `before_send` gate also drops every event while not allowed, so the SDK's own lifecycle and screen events cannot leave either.
- Not allowed means nothing is sent: `track()` returns early, screen views are skipped, person properties are skipped and RevenueCat's `$posthogUserId` is cleared (null).
- `posthog.reset()` clears the opt state and the registered properties, so use `resetAnalytics()` (re-registers the super properties, re-applies the opt state, tells `AnalyticsSync` to re-send the RevenueCat attribute). Nothing calls it today (no accounts).
- **Known limit:** a person in those countries whose phone is set to another region is not caught: the phone's region is the only signal used.
- The old saved field `settings.analytics` (from an older TestFlight build) is ignored when settings are read (`hydrateSettingsState` copies known fields only); it is simply not carried forward.

## Properties

**On every event** (registered once at client creation, and again after `resetAnalytics()`):
`app`, `app_id` (bundle id / package), `platform` (`ios` / `android`), `app_version`, `environment` (`production` for a store build, i.e. the same `isStoreBuild()` marker Sentry uses; otherwise `preview`), `plan` (`free` / `plus` / `ai`, once known), `linked` (a partner is connected), `demo_mode`.
No `user_id`: identity is PostHog's anonymous distinct id.

**On events sent through `track()`:** `is_activity` (true unless the event is in `PASSIVE_EVENTS`). PostHog's own lifecycle events (Application Installed / Updated / Opened / Became Active / Backgrounded) and screen views do not carry it. DAU / WAU / MAU: filter on `is_activity = true`. Sessions are PostHog's own (`$session_id`, 30 minutes idle): no custom session events.

**Person properties** (`posthog.setPersonProperties`, which sends one `$set` event with `$set` and `$set_once`): `$set` `platform`, `app_version`, `plan`; `$set_once` `first_app: 'everus'`, `first_seen_date` (YYYY-MM-DD, the phone's local date). Sent only when they differ from what this phone last sent (kv key `analytics:person:v1`): normally once on the first launch after an install or update, and again if the plan changes (a purchase, an expiry). Never in demo mode, never where analytics are not allowed, never with the partner, the couple or anything typed. `linked` is an event property only.

## Identity

Anonymous per install; `identify` is never called; no member id, couple id or name is sent.

## RevenueCat bridge (UNVERIFIED end to end)

After the client starts, and and whenever `resetAnalytics()` runs, `AnalyticsSync` calls `Purchases.setAttributes({ $posthogUserId: <distinct id> })` (null where analytics are not allowed, which deletes the attribute). Every call is guarded with try/catch and awaited off to the side, so it can never block a purchase. Only the real RevenueCat service does it (the development mock and the "no key" service skip it).
**Not verified:** that the attribute reaches RevenueCat, that its server-side PostHog integration (the owner enables it in the RevenueCat dashboard, using the same PostHog project token) lands renewals, cancellations, expirations and trials on the same person, nor which event names it produces. Check one real sandbox purchase before relying on it. RevenueCat's events come from its server, so they are not affected by the region rule except through the cleared attribute.

## Event catalog

Properties are kinds, counts, booleans and error codes only. `track()` is called after the save succeeds, never per keystroke, render or request.

| Event | Trigger | Properties | Type | Purpose |
|---|---|---|---|---|
| `onboarding_started` | First onboarding screen shows, once per install (kv `analytics:onboarding-started:v1`) | none | passive | Top of the onboarding funnel |
| `welcome_skipped` | Skip on a welcome page | `slide` | passive | Where people leave the welcome |
| `onboarding_reminders` | The notification question at the end of onboarding | `choice` allowed / denied / not_now | passive | Permission answer rate |
| `onboarding_completed` | "Start" on the last page | `linked` | **active** | Onboarding funnel end |
| `partner_linked` | A partner connected by code or QR | `reconnected` | **active** | **Activation milestone** |
| `partner_unlinked` | Unlink finished | none | passive | Churn signal |
| `account_deleted` | "Delete everything" finished | none | passive | Churn signal |
| `memory_added` | A memory saved | `photo_count`, `video_count`, `shared`, `from_plan` | **active** | Core use |
| `note_sent` | A love note / letter sent or scheduled | `kind`, `scheduled`, `with_media` | **active** | Core use |
| `pulse_sent` | "Thinking of you" heart sent from the Heart lamp (the lamp's first-touch heart; the Pulse button was removed 2026-11-25) | none | **active** | Daily touchpoint |
| `lamp_style_changed` | A Pro lamp style picked on the Heart lamp (bulb colour or heartbeat rhythm) | `kind` (`colour` or `rhythm`; never which one) | **active** | Pro feature use |
| `envelope_style_set` | A love note sent with a Pro envelope style (seal colour, monogram or paper) | `seal`, `monogram`, `paper` (booleans: which parts were styled; never the letters or colours) | **active** | Pro feature use |
| `answer_saved` | An answer saved in Connect (daily question, This or That, quiz, check-in) | `kind` | **active** | Connect engagement |
| `challenge_started` | A challenge started | none | **active** | Secondary use |
| `challenge_day_marked` | A challenge day ticked | `completed` | **active** | Secondary use |
| `plan_created` | A date plan saved | `kind`, `has_date` | **active** | Plans use |
| `date_idea_saved` | An idea saved from the deck | none | **active** | Plans use |
| `memory_map_viewed` | The memory map (Pro) opened | `pin_count_bucket` (`none`, `1-5`, `6-20`, `21+`; never a place) | **active** | Pro use |
| `year_recap_viewed` | The Year in Love recap (Pro) opened | `year_has_data` (boolean; never the year's contents) | **active** | Pro use |
| `year_recap_shared` | The recap shared from its screen | `kind` (`card` or `pdf`) | **active** | Pro use |
| `visit_plan_added` | A visit saved for the first time in the Visit planner (Pro) | `booked`, `has_flight_notes`, `has_cost` (booleans; never the places, notes, flight text or amount) | **active** | Pro use |
| `milestone_added` | A milestone saved | `with_photo`, `shared` | **active** | Story use |
| `expense_added` | A budget entry saved | `category` | **active** | Budget use |
| `open_when_sealed` | An Open-When set sealed | `item_count` | **active** | Letters use |
| `capsule_sealed` | A time capsule sealed | `item_count` | **active** | Letters use |
| `journal_entry_saved` | A private journal entry saved (text never sent) | `kind` | **active** | Private-space use |
| `evy_question_asked` | A question put to Evy (text never sent) | `mode` | **active** | AI use (premium) |
| `evy_error` | Evy failed | `mode`, `error_code` | passive | AI health |
| `paywall_viewed` | Paywall shown | `reason` | passive | Monetization funnel |
| `purchase_started` / `_completed` / `_cancelled` / `_pending` / `_failed` | Purchase sheet outcomes | `package_type` | passive | Monetization funnel |
| `purchases_restored` | Restore finished | `found` | passive | Monetization |
| `rating_trigger_detected` | An accomplishment counted toward the in-app rating question (`features/review`, playbook `docs/RATING.md`) | `trigger_name`, `milestone_name` (`count_<n>` for plain ones), `strong` | passive | Which accomplishments lead to a question |
| `rating_prompt_eligible` | The rules allowed a question; it waits for a calm screen | `trigger_name`, `milestone_name`, `accomplishments`, `sessions` | passive | Eligibility |
| `rating_prompt_shown` | The question appeared | `trigger_name`, `milestone_name`, `prompt_number` | passive | Prompt volume |
| `rating_prompt_dismissed` | "Not now" or closed without answering | `how` closed / not_now | passive | Decline rate |
| `rating_positive_response` | "Yes, I love it" | `trigger_name`, `milestone_name` | passive | Sentiment |
| `native_review_requested` | The store's own review sheet was asked for. **Not a review count:** neither store says whether it showed or a review was written | `outcome` requested / unavailable / error | passive | Store hand-off |
| `rating_feedback_submitted` | "It's okay" / "Not really" with a fixed reason | `sentiment`, `reason` (fixed id), `with_note` (mail app opened, never the text) | passive | What could be better |
| `rating_cooldown_applied` | A cooldown started after an answer | `outcome`, `days` | passive | Rule check |
| `$set` (SDK) | Person properties changed since last sent, see above | `$set`, `$set_once` | n/a | Segmenting people by plan, version, platform |
| `$screen` (SDK) | Each navigation: the route pattern, e.g. `/memory/[id]`, never a path with ids | `$screen_name` | n/a | Screen counts |
| Application Installed / Updated / Opened / Became Active / Backgrounded (SDK) | App lifecycle | SDK's own | n/a | Retention, sessions |

The 18 phase-1 events were all kept (no two are redundant). Not added: `signed_up` / `signed_in` / `signed_out` (no accounts), `demo_mode_toggled` (development only), `feature_used` / `feature_viewed` (the event quota is shared by six apps; screen views and the events above cover it), session events (PostHog sessions are automatic), a consent event (there is no consent).

## Activation milestone

**`partner_linked`**: EverUs is a two-person product, so the first meaningful action is connecting the partner. A person is "activated" when `partner_linked` is followed by any `is_activity = true` event (a memory, note, answer or plan) within 7 days. Single-phone fallback for people who haven't connected: the first `memory_added`, `note_sent` or `answer_saved`. Funnel: `onboarding_started` → `onboarding_completed` → `partner_linked` → first active event.

## Feature map

- **Core (free):** memories (`memory_added`), love notes and pulse (`note_sent`, `pulse_sent`), daily question and Connect (`answer_saved`), onboarding and linking (`onboarding_completed`, `partner_linked`).
- **Secondary (free):** plans and ideas (`plan_created`, `date_idea_saved`), milestones (`milestone_added`), budget (`expense_added`), challenges (`challenge_started`, `challenge_day_marked`), journal (`journal_entry_saved`), Open-When and capsules (`open_when_sealed`, `capsule_sealed`).
- **Premium (EverUs Pro, entitlement `everus_pro`; Plus and AI both read it):** Ask Evy (`evy_question_asked`, `evy_error`), limits lifted on photos and albums, scheduled notes, accents, and so on; the funnel is `paywall_viewed` → `purchase_*` (the plan is split by the `plan` property). `from_plan` on `memory_added` and `with_media` / `scheduled` on `note_sent` show use of gated options.

## What is NOT sent

Names, partner names, nicknames, notes, letters, messages, journal or mood text, answers, quiz results, dates of personal events, amounts, photos, videos, voice notes, places, Evy's questions or replies, the couple id, member id, partner id, RevenueCat user id, push tokens, IP-derived location beyond what PostHog's own server logs. No session replay, no autocapture, no error tracking. Event properties never include free text; `*_error` events carry `error_code` only. No per-request or per-render events.

## Not verified

- Anything reaching PostHog (release builds only; nothing was sent), including `is_activity`, the super properties, the `$set` event and the opt-out behaviour and `before_send` gate of the SDK in a real build.
- The RevenueCat bridge end to end (above).
- The region rule on a device set to an EU / UK region (tsc, lint and unit tests only).
- Android.
- That PostHog's lifecycle events really stay unsent while off at first launch (`defaultOptIn: false`, `optOut()` and the `before_send` gate).

## Wording that must change before a build that carries this ships

EverUs's published privacy page and in-app text currently say there is no analytics; **not edited here** (owner's call). There is no switch, so none of the wording may mention one:

1. **Site** `fordytech-marketing/src/app/everus/privacy/page.tsx`
   - The header comment (lines 16-17): "The app has no analytics, advertising or crash-reporting SDK at this date".
   - Line 33: "EverUs doesn’t include advertising or analytics code." Replace with: EverUs doesn't show ads; it counts anonymously which features are used (PostHog) and reports crashes (Sentry).
   - Add a section: what is counted (feature use, screens, app version, platform, plan), that nothing about the relationship, notes, photos or messages is included, that it is tied only to a random id made on the phone, that RevenueCat can forward subscription events (renewal, cancellation) under that id, and PostHog as the processor (US cloud). **It must also say that analytics are not collected in the European Union, the European Economic Area, the United Kingdom and Switzerland** (decided by the region set on the phone). Do not mention a setting or a way to turn it off: there is none. Crash reports (Sentry) belong here too: the page says there is no crash-reporting SDK, but Sentry is already in the app.
   - Section 12 "What we don’t do" can stay (no advertising, no cross-app tracking), but "track you" should not contradict the new section.
2. **In-app** `src/features/us/strings.ts` `privacy`: `intro` ("EverUs has no accounts and no ads.") is still true; add a short block (title + text) saying usage counts are anonymous, include nothing about your relationship, notes, photos or messages, and are not collected in the EU, EEA, UK and Switzerland. No mention of a setting. **Not edited** (owner said not to touch in-app privacy text).
3. `docs/APP_REVIEW_NOTES.md` line 41: "No analytics, advertising or crash-reporting SDKs." → PostHog (anonymous usage counts, off in the EU, EEA, UK and Switzerland) and Sentry crash reports; no advertising.
4. **App Store privacy form / Play Data safety:** declare Usage Data (product interaction) and Diagnostics (crash, performance), collected, not linked to identity, not used for tracking; PostHog and Sentry as processors; and RevenueCat's purchases as before.
5. **What's New:** EverUs has no What's New sheet or `assets/store/app-store/WHATS_NEW.md` yet (see CLAUDE.md, Versions). Do not announce a setting; if a line is wanted: "We now count, anonymously, which features are used, to improve EverUs. Nothing about your relationship, notes, photos or messages is ever included."
