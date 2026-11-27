# EverUs design system (owner's brief, 2026-11-22)

The owner's UI/UX brief, verbatim in substance. **It replaces the "Look" section of
`2026-11-22-everus-app-design.md`** and, for EverUs only, the playbook's Material Symbols, true-black dark mode and
"identical iPhone design on Android" rules. Claude's readings of it are marked **[call]**.

## Brand
EverUs. "Two people. One story. A lifetime of memories." Romantic but sophisticated, elegant and timeless,
minimalist and modern, warm, premium, personal. Editorial magazine + premium lifestyle + modern iOS. **Not** a
generic dating app, nothing childish: no heart overload, no pink gradients.

## Color tokens
Light: background `#FAF7F2`, backgroundSecondary `#F7E9EE`, softRose `#E8BFC7`, dustyPink `#C98798`, burgundy
`#713B4C` (primary), mauve `#A98A9B`, text `#343039`, textSecondary `#6E6878`, card `#FFFFFF`, divider `#EEE7E5`,
success `#6E927C`, warning `#D5A46B`, error `#C76B73`.
Dark: background `#19171C` (deep charcoal), surface `#25212A` (dark plum), primary `#D69AA9` (muted rose),
secondary `#A98A9B`, text `#F6EFF1`, divider `#39323C`. Not an inversion: intentional photos, cards, dialogs and
navigation in dark. **[call]** Derived tokens the brief doesn't list (dark textSecondary, dark
backgroundSecondary, primarySoft, ink on primary, pressed states, error/success in dark) are chosen to meet WCAG
AA contrast against their surfaces, and recorded in `src/constants/theme.ts`.
All colors as tokens; no hardcoded colors in screens. Appearance: **System, Light, Dark** (manual selection
persisted in settings).

## Type
Playfair Display for headings; Playfair Display Italic for decorative dates and special messages; Inter for body,
buttons, labels and UI; Inter tabular numerals for counters. Clear hierarchy, readable on small phones (Dynamic
Type respected).

## Shape and space
Cards radius 18–24 (**[call]** 20 default, 24 for hero/photo cards), buttons 14–16 (**[call]** 14, so buttons are
rounded rectangles, not capsules), 8-point spacing, soft shadows and subtle borders (prefer one or the other, avoid
unnecessary borders), large photography, spacious layouts.

## Icons and motion
**Lucide outline icons** (`lucide-react-native`). Subtle, elegant transitions and animations (respect Reduce
Motion); haptics for meaningful interactions only. Avoid excessive gradients, hearts, borders, crowding.

## Navigation
Five tabs: Home, Story, Connect, Plans, Us — minimal, consistent on both platforms.

## Platforms
iOS: safe areas, native transitions, widgets where feasible, Liquid Glass only where it improves usability and fits
(**[call]**: the system tab bar and floating controls over photos; content stays solid). Android: Android
navigation conventions (system back, predictive back, edge-to-edge status and navigation bars styled to the
theme, ripple feedback), widgets where feasible, the same visual identity; don't copy iOS-only behavior where
Android differs.

## Screens
- **Home** (the showpiece): couple profile and cover photo, relationship duration prominent, anniversary
  countdown, featured memory, daily question card, upcoming date plans, quick actions. Photography + typography +
  whitespace.
- **Story**: an elegant digital scrapbook: photo-first memory cards, vertical timeline, date and place, captions,
  albums, milestone markers, search and filters, add memory.
- **Connect**: daily question cards, separate partner answers, reveal-together interaction, challenges,
  appreciation prompts, completion indicators, love notes, AI companion when available.
- **Plans**: date ideas, shared wishlist, calendar, travel destinations, budget, upcoming events, bucket list.
- **Love Notes**: digital letters: love letters, Open When letters, scheduled messages, voice notes,
  stationery-inspired presentation.
- **Us / Settings**: couple profile, personal info, private journal, appearance, notifications, subscription,
  privacy and account settings. Organized and minimal.

## Component library (all themed)
PrimaryButton, SecondaryButton, IconButton, CoupleHeader, RelationshipCounter, AnniversaryCard, MemoryCard,
MemoryTimeline, MilestoneCard, DailyQuestionCard, ChallengeCard, DatePlanCard, LoveNoteCard, ProfileAvatar,
EmptyState, LoadingState, ErrorState, BottomNavigation, SectionHeader, ThemeSelector, ConfirmationDialog.
**[call]** Generic ones live in `src/components/ui/` (PrimaryButton and SecondaryButton are variants of `Button`
exported under those names); EverUs-specific composites live in `src/components/` when two features use them,
else in the owning feature's `components/`.

## Evy, the Love Bunny (owner's mascot sheet, 2026-11-22)
**New look (2026-11-23):** the official sheet is `assets/brand/evy-official.jpg` (soft flat storybook drawing); poses
are drawn from it by `scripts/evy/generate-poses.mjs` and cut by `scripts/evy/evy-cut.py`. Errors and "not found" use
`sorry`; `listening` is new; `EvyHead` gives her head alone in ten feelings for small places. The rest of this section
(where she appears, one per screen) still applies; the sheet and cut script named below are the old look.
Evy is EverUs's mascot **and the AI companion's persona** ("this is the mascot ai"): warm, friendly, romantic;
cheers milestones, reminds of special moments. The sheet is `assets/brand/evy-sheet.png`; the cut-out poses are
`assets/images/evy/*.webp` (made by `scripts/evy/evy-poses.py`, Apple Vision subject lift, transparent):
`hero` (sitting, hugging the logo heart), expressions `happy`, `excited`, `in-love`, `cheerful`, `surprised`,
`sleepy`, and actions `question` (daily questions), `milestone` (cake), `memories` (camera), `date-plans` (map),
`love-notes` (envelope); `avatar.webp` (round portrait, for the companion's chat); `logo-mark.png` (the EverUs
interlocked-hearts mark, white for tinting) and `assets/images/logo-splash.png` (burgundy).
**[call] Where Evy appears, so she stays charming and never childish:** onboarding (hero), the companion (avatar
and replies, "Ask Evy"), empty states (the matching action pose: `question` for questions, `memories` for an
empty story, `date-plans` for plans, `love-notes` for notes, `sleepy` for "nothing yet"), celebrations (anniversary
and milestone days: `milestone`, `in-love`), the reveal moment (`excited`/`surprised`), and errors (`surprised`).
Never on every card, never in the tab bar, at most one Evy per screen. The poses are ~140 px in the source sheet
(enlarged 3x); a higher-resolution sheet from the owner would make them sharper.

## Technical
Use the existing architecture: StyleSheet + tokens (no NativeWind), Redux for persisted settings (no Zustand; the
brief allows the existing solution). Don't break sync, subscriptions or navigation.

## Delivery
Every screen follows one design language (not only Home); loading, empty, error and offline states; both themes;
small and large phones; keyboard and safe areas checked. Final report: design changes, component inventory, tokens,
screens, remaining inconsistencies, build and test results.
