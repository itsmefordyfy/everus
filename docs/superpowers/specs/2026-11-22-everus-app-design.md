# EverUs: the whole app (design, 2026-11-22)

Source: the owner's business plan (`relationship_app_business_plan_revised.pdf`, November 2026), the owner's
answers on 2026-11-22, and Claude's calls (marked **[call]**; change any of them by saying so).

## Intent

A private shared space for two people already together: a days-together counter, a shared story of memories and
milestones, daily questions answered apart and revealed together, date plans, love notes, a private journal the
partner can never see, time capsules, widgets, and an optional AI companion. Promise: "Two people. One story. A
lifetime of memories." Couple-first, meaningful over noisy, private by default, useful without AI, built to last.

**Owner's request (2026-11-22): build every module and feature in the plan**, not only the MVP. Built in the plan's
phase order (MVP, Engagement, AI, Growth) so each layer stands on a working one.

## Owner decisions (2026-11-22)

- **No accounts, no login.** Partners connect by QR: one shows their code, the other scans it, both confirm.
  ("no login accounts needed, they need to show each qr code to connect to each other")
- **Backend: the Supabase project all the owner's apps share** (CarMind's project; tables and functions prefixed
  `everus_`, a private storage bucket `everus-media`). Anonymous sign-ins are already on there (Pawfetti, CarMind).
- The owner was told: with no sign-in, a lost phone is recovered through the partner (below) or a backup, never a
  password.

## Non-goals (from the plan's "what not to build")

A chat app; compatibility scores or diagnoses; marketplaces; AI on private content by default; video generation;
a social feed. No ads.

## Identity and linking

- On first launch each phone gets a **Supabase anonymous identity** in Everus' own client and session (storage key
  `everus-auth`, mirrored in the Keychain via `expo-secure-store` so a reinstall on the same phone keeps it).
  Nobody sees an account. Created lazily: the app works fully offline and alone before linking.
- **Connect screen** (onboarding and Us → Partner): one screen with **My code** (a QR, `everus:///link?invite=<64
  hex>`, valid 10 minutes, single use, regenerated while shown) and **Scan their code** (camera, `expo-camera`
  barcode scanning). Either partner can do either side. The scanner shows "Connect with <name>?" with what will be
  shared and what stays private; Connect is explicit. Both phones then show "You're connected".
- Server: `everus_create_invite()` (hash of the token stored, 10 min), `everus_accept_invite(token, name)`.
  A couple has at most two members. **[call]** If the inviter already has a partner, the invite is a
  **reconnect** invite only when the inviter chooses "Reconnect a new phone" (their partner lost their phone):
  accepting replaces the other member. Otherwise `already_linked`.
- **Before linking**, everything is local; linking uploads both phones' shared content into the new couple
  (merge, nothing overwritten; the couple profile is last-write-wins and the app asks which start date to keep
  when the two differ). **[call]**
- **Unlink** (Us → Partner → Unlink, with a full explanation first): the couple's server copy (rows and photos) is
  deleted; **each phone keeps its own copy of the shared story as an archive**, read-only for the other person's
  items; capsules still locked that the partner wrote never reached this phone, so they're gone for this person;
  the subscription stays with its payer. **[call]**
- **Lost phone:** the partner's phone (and the server) still hold everything shared: the new phone scans a
  reconnect code from the partner and pulls the story back. The **private journal** lives only on the phone, so
  it is lost with the phone unless the owner made a backup (Us → Backup: export file). **[call]**

## Data

**The phone is the source of truth** (SQLite, `expo-sqlite`, append-only migrations). Shared tables sync to one
server table as JSON rows, exactly as Pawfetti's Family Sharing does:

`everus_records(couple_id, tbl, id, data jsonb, updated_at, updated_by, deleted, primary key (couple_id, tbl, id))`.
Every read and write goes through security-definer functions that check the caller is a current member
(`everus_push(records)`, `everus_pull(since, cursor)`); direct table access is denied by RLS. Sync is a generic
engine (`features/couple/sync`): outbox of changed rows, push, pull since the last cursor, realtime nudge plus
foreground/interval polls, parents before children, last write wins on `updated_at`.

**Conflicts are never silent [call]:** a pulled row that overwrites a row this phone changed and hadn't pushed yet
keeps the server's version and saves this phone's version to `sync_conflicts`; the item shows "Edited by both of
you" with "Use my version".

**Server-enforced reveals** (not client filtering): `everus_pull` returns
- a partner's row in `answers` only when the caller has a row with the same `gate` (daily question, this-or-that,
  quiz, weekly check-in);
- a row in `capsule_items` only when its capsule's `unlock_at` has passed, or the caller wrote it;
- a love note with `deliver_at` in the future only to its sender.

Photos: compressed on the phone (`expo-image-manipulator`, 1600 px JPEG, plus a 400 px thumbnail), stored in the
private bucket at `<couple_id>/<file>`, readable only by members (storage RLS through `everus_is_member`). Video
(memories, ≤ 60 s) and voice notes (notes, capsules) go to the same bucket. Files live locally in the documents
folder (`documents://` URIs) and are downloaded on demand.

### Tables (S = synced, L = this phone only)

| Table | | Columns (besides id, created_at, updated_at, updated_by, deleted_at) |
|---|---|---|
| `couple_profile` | S | single row `profile`: start_date, couple_title, cover_photo, theme |
| `people` | S | id = member id ('me' before linking): display_name, nickname, birthday, photo, love_language |
| `milestones` | S | title, date, kind (first_date, anniversary, engagement, wedding, birthday, moved_in, custom), repeats_yearly, remind_days_before, icon, note, memory_id |
| `memories` | S | title, caption, happened_on, place_name, lat, lng, is_favorite, milestone_id |
| `memory_media` | S | memory_id, kind (photo, video), uri, remote_path, thumb_uri, thumb_remote_path, width, height, duration_ms, position |
| `albums` / `album_memories` | S | title, cover_memory_id, position / album_id, memory_id |
| `answers` | S, gated | gate, kind (daily, this_or_that, quiz, checkin), prompt_id, member_id, value (text or JSON) |
| `answer_reactions` | S | gate, member_id, emoji |
| `challenge_runs` / `challenge_days` | S | challenge_id, started_on, status / run_id, day, member_id, done_at, note |
| `plans` | S | kind (date_idea, wishlist, bucket, travel, goal), title, notes, budget_cents, currency, status (idea, planned, done, skipped), planned_for, place_name, link, memory_id |
| `plan_votes` | S | plan_id, member_id, vote (love, maybe, no) |
| `notes` | S, gated | kind (note, good_morning, good_night, photo, voice, pulse), body, media, deliver_at, to_member |
| `note_reads` / `note_reactions` | S | note_id, member_id, read_at / emoji |
| `capsules` | S | kind (capsule, open_when), title, condition, unlock_at, for_member, cover |
| `capsule_items` | S, gated | capsule_id, kind (letter, photo, voice), body, media |
| `capsule_opens` | S | capsule_id, member_id, opened_at |
| `journal_entries` | L | kind (entry, gratitude, reflection, note), title, body, mood, prompt_id |
| `moods` | L | date, mood (1–5), note |
| `ai_chats` / `ai_messages` | L | AI companion history (Us → AI → Clear history) |
| `sync_outbox`, `sync_state`, `sync_conflicts`, `deleted_rows` | L | sync bookkeeping |

Ids are made on the phone (`expo-crypto` UUIDs); rows that must be unique per person use composite ids
(`<gate>:<member>`), so a retry or a second phone can't duplicate them.

## Navigation (the plan's five tabs)

1. **Home**: couple header (names, photos, cover), live days-together counter (years · months · days, total days,
   hours ticking), next anniversary countdown, upcoming milestones, today's question card, recent memories,
   upcoming plans, partner nudge ("Alex answered today's question").
2. **Our Story**: timeline of memories by month with milestones inline; Albums; Favorites; search (keyword,
   date); memory detail (photo pager, video, caption, place, who added); add/edit memory (photos from library or
   camera, video, date, place, album, milestone); scrapbook export (PDF, Plus).
3. **Connect**: today's question (answer → wait → reveal, react), This or That, couple quizzes, conversation
   starters, weekly check-in, challenges (7 Days of Appreciation, 30 Days of Better Communication, 14 Days of
   Dates), love languages (learn + quiz), love notes & Pulse (one-tap "thinking of you"), scheduled notes,
   Open-When letters, time capsules, AI companion (when enabled).
4. **Plans**: date ideas (with a built-in idea deck), wishlist, bucket list, travel and goals; vote (love / maybe /
   no); plan a date (when, budget, notes, place) → calendar view of the month with plans and milestones; mark done
   → "Turn into a memory"; add to the phone's calendar.
5. **Us**: both profiles, Partner (connection state, invite, reconnect, unlink), Private space (journal,
   gratitude, reflections, mood tracker; a lock with Face ID optional), themes, reminders, subscription, privacy
   (what's shared, what's private), backup/export, delete everything, about.

Onboarding (no login): welcome (3 slides) → your name → your partner's name → when it started → optional photos →
Connect (show code / scan / later) → "What's shared and what's private".

## Notifications

Local (`expo-notifications`): anniversaries and milestone reminders, daily-question nudge at a chosen time
(default 8 PM, off until chosen), capsule unlock, scheduled notes arriving, challenge day reminders. Partner
events (answered, note received, pulse, new memory) are **push** through Expo's push service from the server route
`api/notify` (the partner's Expo push token is stored in `everus_members`). **[call]** Meaningful over noisy: one
push per event type per hour at most, each type switchable.

## Plans and pricing (plan section 8)

Free, **EverUs Plus** and **EverUs AI** (AI includes Plus), through RevenueCat with entitlements `plus` and `ai`
(products `plus_monthly`, `plus_yearly`, `ai_monthly`, `ai_yearly`; prices set in the stores; the plan's ₱149/₱999
and ₱249/₱1,699 are the starting hypothesis). **One purchase covers both partners:** the server route
`api/couple` confirms the payer's entitlement with RevenueCat and stores `plus_until` / `ai_until` on the couple;
both phones read it. With no RevenueCat key the app runs with mock purchases in development (as CarMind).

**Free [call]:** counter, profiles, milestones (up to 10), memories (up to 50, photos only, 4 per memory), daily
question, This or That, conversation starters, wishlist and date ideas, basic theme, basic widget, private journal,
one active challenge. **Plus:** unlimited memories (fair use), video, albums, scrapbook PDF, all challenges,
quizzes, check-ins, love notes with photos and voice, scheduled notes, Open-When letters, time capsules, calendar
and full date planning, all themes and widgets. **AI:** the companion. Nothing is deleted when a plan lapses;
locked parts hide and show again.

## AI companion (plan 5.7; Phase 3)

**The companion is Evy, the Love Bunny** (owner, 2026-11-22): the feature is "Ask Evy", her avatar is
`assets/images/evy/avatar.webp`, and she speaks warmly, briefly, never takes sides. See the design-system doc.

Server route `api/companion` (Gemini, the owner's key, server-only; **the key is not used until the owner says
so**; built and tested with a fake Gemini). Features: draft a message or apology, conversation starters, date ideas
(budget, place, interests), gift ideas (from preferences the user typed), summarize the week's check-ins (only when
both partners turned on "Let AI read our check-ins"), natural-language memory search (the app sends only memory
titles, captions and dates the asker can see), yearly recap story from selected memories. Never sees the private
journal unless the owner explicitly attaches an entry. Usage metered per couple in `everus_ai_usage` (fair use
100 requests a day). Copy says it is not professional advice; it never takes sides, diagnoses, or helps monitor a
partner. History is local and clearable.

## Widgets

iOS (`expo-widgets`): days together, next anniversary countdown, couple photo, today's question. Lock Screen
accessory versions of the counter and countdown. Android: the same through `expo-widgets`' Android support if the
SDK 58 module has it, otherwise left for later and noted. **No Live Activities** (no user-requested benefit yet).

## Look

Fordytech design system (platform-design skill): iPhone design on both platforms, Liquid Glass controls on iOS 26,
frosted on Android, Inter, Material Symbols. **Brand [call]:** a warm rose from the business plan (`#B85C78`
family), soft blush surfaces, true black dark mode. Themes: Rose (default), Lavender, Ocean, Sunset, Sage (Plus
except Rose). Display name **EverUs**. English only.

## Server pieces

- `supabase/migrations/2026112210000_everus.sql`: tables, functions, RLS, storage policies; tested on a throwaway
  local Postgres (`npm run test:sql`). **The owner pastes it into the SQL Editor** (the playbook's rule).
- `src/app/api/couple+api.ts` (plan sharing, delete everything, partner push) and `src/app/api/companion+api.ts`
  (AI). Both need the hosted route deployed with EAS Hosting and server env (`SUPABASE_SECRET_KEY`,
  `REVENUECAT_SECRET_KEY`, `GEMINI_API_KEY`); without them the app keeps working and says what's unavailable.

## Testing

Jest for logic (`*.test.ts` next to the source): counter math, date and anniversary math, gates, the sync engine
against a fake server, conflicts, entitlements, prompt rotation, free limits. SQL tests on local Postgres for
RLS, gating and linking. Screens verified on the iPhone 18 Pro simulator; Android as far as an emulator allows.

## Left to the builder

Copy wording, exact layouts, question and idea content (written for EverUs, never copied from another app),
animation details, component reuse from Pawfetti/Bubblie/CarMind.
