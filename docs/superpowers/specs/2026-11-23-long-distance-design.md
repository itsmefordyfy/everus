# Long distance mode (2026-11-23)

Short design, written from the conversation (owner: "build that feature for those in a long distance relationship").

## Intent
Couples who live apart need a few things that couples under one roof don't: a number to count down to, a way to see
each other's day, and a tiny way to say "I'm thinking of you". EverUs already has the pieces (Plans, Pulse, widgets,
the shared profile); this ties them to an optional mode.

## Goals
- An optional **We're apart** switch (Us → Long distance), shared by both phones. Off: nothing changes anywhere.
- **Next time together**: days until the next visit (weeks and days, the date, a note, a progress bar from the last
  parting), days apart so far, "Plan the visit" (opens a new Plan), and on and after the day an invitation to set the next.
- **Two clocks**: each person's time, sun or moon, "probably asleep" (before 07:00 or from 23:00), the city they typed,
  the hours between you, and the next time you are both awake to talk (shown in your own time).
- **Thinking of you**: Pulse (already built) is placed on Home while the mode is on.

## Non-goals
Distance in kilometres (needs location), a shared video or watch-together room, a flight tracker, a widget button for
Pulse (needs a native interactive widget), goodnight reminders by time zone, a visit tally in Our Story, a Plus gate.

## Approaches considered
1. One optional mode with a Home section and one settings screen (chosen): smallest change, nothing for couples who
   live together, reuses Plans and Pulse.
2. Always-on cards for everyone: clutters Home for most couples.
3. Model the next visit as a milestone: free reminders, but it mixes a countdown with yearly dates and can't carry the
   mode, the parting day or the clocks.

## Data (migration v8, no Supabase SQL: rows are JSON)
`couple_profile`: `apart` (0/1), `apart_since`, `next_visit`, `next_visit_note` (shared, last write wins).
`people`: `city`, `time_zone` (each phone writes only its own row). The time zone is written only while the mode is on and
only when it differs from the phone's, so nothing about where a phone is leaves it otherwise.

## Left to later
Android and dark mode were not looked at; two phones syncing the new fields were not run against Supabase.
