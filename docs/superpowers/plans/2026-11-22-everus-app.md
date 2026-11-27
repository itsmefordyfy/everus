# EverUs (whole app) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build every module of the EverUs business plan as a working Expo app: QR-linked couples with no login, a shared story, connection activities, plans, notes, capsules, a private space, plans/pricing, AI companion and widgets.

**Architecture:** SQLite on each phone is the source of truth; shared tables sync as JSON rows to `everus_records` in the shared Supabase project through member-checked security-definer functions (Pawfetti's Family Sharing model), with server-enforced reveals. Each module is a feature folder (`src/features/<name>/`, public API in `index.ts`) with its own routes; shared UI is ported from Bubblie/Pawfetti.

**Tech Stack:** Expo SDK 58, React 19.3, RN 0.88, Expo Router (typed routes, NativeTabs), TypeScript strict, React Compiler, expo-sqlite, Redux Toolkit (persisted settings), React Query (`useDbQuery`), @supabase/supabase-js (anonymous auth), expo-camera, expo-image-picker/manipulator, expo-notifications, react-native-purchases, expo-widgets, Jest (`@jest/globals`).

**Spec:** `docs/superpowers/specs/2026-11-22-everus-app-design.md` (read it first; it holds every product rule).

## Global Constraints

- Follow `CLAUDE.md` (conventions, layering, no `any`, no formatter, tokens only, Inter, Material Symbols, `expo-image`, `accessibilityRole` + label, ≥ 44 pt targets, `tapFeedback()`).
- Every data screen: loading, error, empty with a next step, content.
- Every local write: `writeRow` / `removeRow` from `src/db/write.ts` (sets `updated_at`, `updated_by`, queues the outbox for synced tables, calls `notifyDataChanged()`). Never raw `DELETE` on a synced table; deletes are soft (`deleted_at`).
- Ids from `newId()` (`src/lib/id.ts`); per-person rows use composite ids (`<gate>:<memberId>`).
- Migrations in `src/db/migrations.ts` are append-only.
- Feature folders import other features only through their `index.ts`. **Do not edit `src/app/_layout.tsx` or another module's files**; give a route folder its own `_layout.tsx` for presentation.
- Strings live in `src/features/<name>/strings.ts` (English only); no literal UI text in components.
- Tests sit next to the source as `*.test.ts`, never inside `src/app/`. Import from `@jest/globals`.
- Display name **EverUs**; brand rose `#B85C78`; dark mode true black.
- `GEMINI_API_KEY` is never called live; AI is tested with a fake Gemini.
- No commits unless the owner asks.

## Review Focus

1. Two phones in different time zones answering "today's" question: each reveal must pair answers of the same `gate` (`daily:<YYYY-MM-DD>` of the answering phone), and yesterday's question stays answerable (Task 7 test `pairs answers only within one gate`).
2. Unlinking while offline or mid-sync: the outbox must not push into a couple this phone no longer belongs to (Task 3 test `drops the outbox after leaving`).
3. A partner editing the same memory at the same time: no silent loss (Task 3 test `keeps my unpushed edit as a conflict`).
4. A Free couple whose payer lapses: nothing deleted, locked parts hidden, counts above the Free limit still readable (Task 11 test `over-limit rows stay readable`).
5. Feb 29 start dates and month-end anniversaries in the counter (Task 2 test `leap-day anniversary falls on Feb 28`).

---

## Wave 1 (foundation; tasks 1–3 run in parallel after the dependency install)

### Task 0: Dependencies (lead)
Install with `npx expo install` (and `npm i -D` for dev): expo-sqlite, @reduxjs/toolkit, react-redux, @tanstack/react-query, @supabase/supabase-js, expo-secure-store, expo-crypto, expo-camera, expo-image-picker, expo-image-manipulator, expo-file-system, expo-notifications, expo-haptics, expo-linear-gradient, expo-blur, expo-sharing, expo-print, expo-calendar, expo-audio, expo-video, expo-local-authentication, expo-localization, expo-clipboard, expo-application, expo-widgets, @react-native-community/datetimepicker, react-native-svg, react-native-purchases, qrcode; dev: @types/qrcode, jest, @jest/globals, the Jest preset Bubblie uses. Copy Supabase public values (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY`) from CarMind's `.env.local` into `.env.local`.

### Task 1: UI foundation
**Files:** `src/constants/theme.ts`, `src/components/themed-text.tsx`, `themed-view.tsx`, `src/components/ui/*` (port from Bubblie), `src/components/app-tabs.tsx` (+ `.android.tsx`), `src/lib/haptics.ts`, `assets/fonts/Inter_*`, `app.json` (expo-font plugin, name "EverUs", splash/brand colors), `src/app/(tabs)/{_layout,index,story,connect,plans,us}.tsx` placeholders; delete the template screens/components.
**Interfaces (produces):** `Colors`, `Spacing`, `Radius`, `Typography`, `Fonts`, `ACCENTS: Record<AccentName, …>` with `AccentName = 'rose' | 'lavender' | 'ocean' | 'sunset' | 'sage'`; `useTheme()` returning the active palette (accent from Redux `settings.accent`, Task 2); `ThemedText` types incl. `figure`; components `Screen, Button, Card, ListRow, Section, SettingsGroup, TextField, DateField, TimeField, Toggle, SegmentedControl, ChipSelect, EmptyState, StateView, Skeleton, Notice, Badge, Icon, IconButton, GlassIconButton, ActionSheet, SwipeableRow, ProgressBar, OptionList, PickerRow, ShortcutTile, EmptyLayout`; `tapFeedback()`.
- [ ] Port, rename Bubblie strings, keep props as in `COMPONENT_CATALOG.md`.
- [ ] Five tabs (Home `home`, Our Story `auto_stories`, Connect `favorite`, Plans `event`, Us `person`) render placeholders.
- [ ] `npx tsc --noEmit` and `npx expo lint` pass for these files.

### Task 2: Data foundation
**Files:** `jest.config.js`, `src/db/{init,migrations,schema,write,use-db-query,use-db-mutation,query-keys,transaction,sync-tables}.ts`, `src/lib/{id,data-changed,dates,kv,member}.ts`, `src/store/{index,settings-slice,hooks}.ts`, `src/providers.tsx`.
**Interfaces (produces):**
- `MIGRATIONS` creating every table in the spec's table list (synced tables get `id TEXT PRIMARY KEY, created_at, updated_at, updated_by, deleted_at`), plus `sync_outbox(tbl, id, queued_at, PRIMARY KEY(tbl,id))`, `sync_state(key PRIMARY KEY, value)`, `sync_conflicts(id, tbl, row_id, mine JSON, created_at)`.
- `SYNCED_TABLES: readonly { name: SyncedTable; parent?: SyncedTable; media?: string[] }[]` in parent-first order.
- `writeRow(table: TableName, row: Record<string, unknown>): Promise<void>`; `removeRow(table, id): Promise<void>` (soft delete + dependents per `DEPENDENTS` map); `getDb()`, `useDbQuery(key, fn)`, `useDbMutation`, `queryKeys`.
- `myMemberId(): string` (UUID in kv, created on first launch; `setMemberId(id)` re-keys `people` and member columns on reconnect).
- `dates.ts`: `togetherParts(start: string, now: Date) => { years, months, days, totalDays }`, `nextAnniversary(start, now) => { date: string; years: number; inDays: number }`, `nextYearly(date, now)`, `localDay(now) => 'YYYY-MM-DD'`, `isoWeek(now) => 'YYYY-Www'`.
- Redux `settings` slice (persisted via `expo-sqlite/kv-store`): `accent`, `onboarded`, `questionReminder: string | null`, `pushPrefs`, `journalLock: boolean`.
- [ ] Tests: `dates.test.ts` (incl. `leap-day anniversary falls on Feb 28`, month-end), `write.test.ts` (outbox queued, soft delete cascades) on an in-memory SQLite (node `better-sqlite3`-style shim as Pawfetti/CarMind tests do).
- [ ] `npm test` passes.

### Task 3: Server + couple engine
**Files:** `supabase/migrations/20261122100000_everus.sql`, `scripts/sql-tests/*` (`npm run test:sql` on a throwaway local Postgres), `src/lib/supabase.ts`, `src/features/couple/{api/couple-api.ts, lib/codes.ts, lib/state.ts, sync/engine.ts, sync/scheduler.ts, sync/realtime.ts, sync/media.ts, components/couple-sync.tsx, hooks/use-couple.ts, index.ts}`.
**SQL (produces):** tables `everus_couples(id, created_at, plus_until, ai_until, payer_user)`, `everus_members(couple_id, member_id text, user_id uuid unique, display_name, push_token, joined_at)`, `everus_invites(id, user_id, code_hash, kind ('link'|'reconnect'), expires_at, used_at)`, `everus_records`, `everus_ai_usage(couple_id, day, count)`; functions `everus_state()`, `everus_create_invite(p_kind text, p_member_id text, p_name text)`, `everus_accept_invite(p_code text, p_member_id text, p_name text)` → `{couple_id, member_id, partner}`, `everus_push(p_records jsonb)`, `everus_pull(p_since timestamptz, p_after_tbl text, p_after_id text, p_limit int)`, `everus_unlink()`, `everus_set_push_token(p_token text)`, `everus_is_member(p_couple uuid)`; RLS deny-all on tables; storage policies on bucket `everus-media`. Gating rules exactly as the spec's "Server-enforced reveals".
**Client (produces):** `useCouple() => { status: 'solo' | 'linked' | 'unknown'; coupleId; partner: { memberId; name } | null; plan: { plus: boolean; ai: boolean } }`; `createInvite(kind)`, `acceptInvite(code)`, `unlink()`, `requestSync()`; `<CoupleSync />` mounted once by the lead.
- [ ] SQL tests: linking, third person refused, reconnect replaces member, RLS denies direct reads, `pairs answers only within one gate`, locked capsule items hidden, future notes hidden from recipient, unlink deletes records.
- [ ] Engine tests against a fake server: push then pull round trip, `keeps my unpushed edit as a conflict`, `drops the outbox after leaving`, parents before children, media upload once.

## Wave 2 (modules; tasks 4–9 run in parallel)

Each task owns `src/features/<name>/` and the listed routes, uses Task 1 components and Task 2 `writeRow`, and ends with tsc/lint/tests clean for its files.

### Task 4: Onboarding, Connect and Us — `features/onboarding`, `features/us`, routes `app/onboarding/*`, `app/connect/*` (`index` with My code / Scan, `confirm`), `app/(tabs)/us.tsx`, `app/us/*` (profile edit, partner, unlink with consequences, privacy, themes, reminders, backup/export JSON + photos, delete everything, about). `useNeedsOnboarding()` gates the tabs (exported for the lead to wire).
### Task 5: Home and milestones — `features/home`, `features/milestones`; `app/(tabs)/index.tsx`, `app/milestones/*`; live counter (ticks), anniversary countdown, upcoming milestones, today's question card (links `/connect/question`), recent memories, upcoming plans, partner nudges; local notifications for milestones (`scheduleMilestoneReminders()`).
### Task 6: Our Story — `features/story`; `app/(tabs)/story.tsx`, `app/memory/*`, `app/albums/*`; timeline, albums, favorites, search, add/edit with photos (library/camera), video, place, album, milestone; photo pager; scrapbook PDF (`expo-print`).
### Task 7: Connect activities — `features/connect`; `app/(tabs)/connect.tsx` hub (tiles also for `/notes`, `/capsules`, `/open-when`, `/companion` owned by Tasks 8 and 12), `app/connect/question`, `this-or-that`, `quiz/*`, `starters`, `checkin`, `challenges/*`, `love-languages/*`; content banks in `features/connect/content/` (≥ 180 daily questions, 60 this-or-that, 5 quizzes × 10, 80 starters, 3 challenges, love-language lessons + quiz) written for EverUs; reveal flow; tests `questionFor(day)` rotation and reveal state.
### Task 8: Notes, Pulse, Open-When and Time Capsules — `features/notes`, `features/capsules`; `app/notes/*`, `app/capsules/*`, `app/open-when/*`; voice notes (`expo-audio`), photos, scheduled delivery, unlock countdowns, open ceremony; tests for lock state.
### Task 9: Plans and Dreams — `features/plans`; `app/(tabs)/plans.tsx`, `app/plan/*`; idea deck (≥ 60 date ideas), wishlist, bucket, travel, goals, votes, month calendar with plans + milestones, add to device calendar (`expo-calendar`), "Turn into a memory".

## Wave 3 (cross-cutting)

### Task 10: Private Space — `features/private`; `app/private/*`: journal, gratitude, reflections (prompts), mood tracker with a 30-day chart, optional Face ID lock (`expo-local-authentication`), "Share with partner" copies an entry into a love note. Never synced (test that `journal_entries` and `moods` are absent from `SYNCED_TABLES`).
### Task 11: Plans and pricing — `features/subscription`; `app/paywall.tsx`, `app/api/couple+api.ts` (`share_plan`, `delete_everything`, `notify`); RevenueCat with mock fallback; `usePlan() => { plus; ai; loading }` from own entitlement OR couple `plus_until/ai_until`; `FREE_LIMITS = { memories: 50, milestones: 10, photosPerMemory: 4, activeChallenges: 1 }`; `requirePlus(feature)`; gate every Plus surface listed in the spec; tests incl. `over-limit rows stay readable`.
### Task 12: AI companion — `features/companion`; `app/companion/*`, `app/api/companion+api.ts`; modes `draft`, `starters`, `date_ideas`, `gifts`, `checkin_summary` (both consented), `memory_search`, `recap`; per-couple metering; consent screen; fake-Gemini route tests.
### Task 13: Widgets and push — `features/widgets` (expo-widgets: counter, countdown, photo, question; Lock Screen accessories), `features/notify` (Expo push token → `everus_set_push_token`, partner push through `api/couple` `notify`, preferences); app.json plugin entries.
### Task 14: Integration (lead)
Wire `CoupleSync`, onboarding gate, notification runners and widget sync in `src/app/_layout.tsx`; `CLAUDE.md` current state and owner decisions; full `npm run check`, `npm test`, `npm run test:sql`; run on the iPhone 18 Pro simulator and look at every tab.
