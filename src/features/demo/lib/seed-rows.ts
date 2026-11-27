import type { LocalTable, SyncedTable } from '@/db/schema';
import { addDays, addMonths, isoWeek, localDay } from '@/lib/dates';
import { DEMO_ME_NAME, DEMO_PARTNER_ID, DEMO_PARTNER_NAME } from '@/lib/demo';

import { DEMO_PHOTOS, demoPhotoUri, type DemoPhoto } from '../photos';

/**
 * The demo couple's story (pure): Mia (this phone) and Leo, about three and a half years together. Every date is
 * relative to `today`, so the counter, countdowns, "up next" and today's question always look current. Rows the
 * partner "wrote" carry Leo's id in `updated_by`, which is how the app tells sender and author.
 */

export type SeedRow<T extends string> = { table: T; row: Record<string, unknown> };
export type DemoRows = { shared: SeedRow<SyncedTable>[]; local: SeedRow<LocalTable>[] };

export type DemoQuestions = { today: string; yesterday: string };

const stamp = (day: string, time = '12:00') => `${day}T${time}:00.000Z`;

export function buildDemoRows(me: string, today: Date, questions: DemoQuestions): DemoRows {
  const leo = DEMO_PARTNER_ID;
  const day0 = localDay(today);
  const d = (offset: number) => addDays(day0, offset);
  const start = addMonths(addDays(day0, -11), -42); // ~3½ years ago
  const shared: SeedRow<SyncedTable>[] = [];
  const local: SeedRow<LocalTable>[] = [];
  const add = (table: SyncedTable, row: Record<string, unknown>, by: string, day = d(0)) =>
    shared.push({ table, row: { created_at: stamp(day), updated_at: stamp(day), updated_by: by, deleted_at: null, ...row } });

  // The two of you.
  // Long distance is on: Leo is in Lisbon (Mia's own city and clock are left unset, since "my clock" is always the phone's own zone and a made-up city beside it would disagree), the last visit ended 33 days ago, and the next one is a plan (below), not a date typed
  // on the Long distance screen, so the countdown follows the visit planner.
  const lastTogether = d(-33);
  add('couple_profile', { id: 'profile', start_date: start, couple_title: null, cover_photo: demoPhotoUri('cover-bench-sunset'), theme: null, apart: 1, apart_since: lastTogether, next_visit: null, next_visit_note: null }, me, start);
  add('people', { id: me, display_name: DEMO_ME_NAME, nickname: null, birthday: '1996-06-03', photo: demoPhotoUri('mia'), love_language: 'words' }, me, start);
  add('people', { id: leo, display_name: DEMO_PARTNER_NAME, nickname: null, birthday: '1995-12-09', photo: demoPhotoUri('leo'), love_language: 'time', city: 'Lisbon', time_zone: 'Europe/Lisbon' }, leo, start);

  // Milestones.
  const movedIn = addMonths(start, 17);
  const engaged = d(-41);
  add('milestones', { id: 'demo-ms-first-date', title: 'Our first date', date: start, kind: 'first_date', repeats_yearly: 1, remind_days_before: 7, icon: null, note: 'Coffee that turned into dinner.', memory_id: 'demo-m-cafe' }, me, start);
  add('milestones', { id: 'demo-ms-moved-in', title: 'Moved in together', date: movedIn, kind: 'moved_in', repeats_yearly: 1, remind_days_before: 0, icon: null, note: null, memory_id: 'demo-m-apartment' }, leo, movedIn);
  add('milestones', { id: 'demo-ms-engaged', title: 'Engaged', date: engaged, kind: 'engagement', repeats_yearly: 1, remind_days_before: 3, icon: null, note: 'At the bench where we watched our first sunset.', memory_id: null }, me, engaged);

  // Memories, photo first.
  // `lat` / `lng` are the places the memory map pins (only the trips; the rest have no place yet, so the map also shows its
  // "memories have no place yet" line).
  const memories: { id: string; title: string; caption: string | null; day: string; place: string; fav: boolean; by: string; photos: DemoPhoto[]; milestone?: string; at?: [number, number] }[] = [
    { id: 'demo-m-cafe', title: 'Where it began', caption: 'The little café on 4th. Two coffees, then dinner, then a walk home that took two hours.', day: start, place: 'Café Lune', fav: true, by: me, photos: ['cafe-first-date'], milestone: 'demo-ms-first-date' },
    { id: 'demo-m-santorini', title: 'Santorini sunsets', caption: 'Our first trip. We clapped for the sun every evening like everyone else.', day: addMonths(start, 7), place: 'Oia, Santorini', fav: true, by: leo, photos: ['santorini', 'beach-sunset'], at: [36.4618, 25.3753] },
    { id: 'demo-m-apartment', title: 'First apartment', caption: 'Boxes everywhere, takeout on the floor, the best night.', day: movedIn, place: 'Our place', fav: true, by: me, photos: ['first-apartment', 'morning-tea'], milestone: 'demo-ms-moved-in' },
    { id: 'demo-m-tuscany', title: 'Tuscany road trip', caption: 'Cypress roads, too much pecorino, a vineyard we keep talking about.', day: addMonths(start, 23), place: "Val d'Orcia", fav: false, by: leo, photos: ['tuscany-villa', 'vineyard'], at: [43.0775, 11.6150] },
    { id: 'demo-m-bruges', title: 'Bruges by boat', caption: null, day: addMonths(start, 30), place: 'Bruges', fav: false, by: me, photos: ['bruges-canal'], at: [51.2093, 3.2247] },
    { id: 'demo-m-balloon', title: 'Balloon at sunrise', caption: 'Up at 4 a.m. and worth every minute.', day: d(-128), place: 'Cappadocia', fav: false, by: leo, photos: ['balloon-ride'], at: [38.6431, 34.8289] },
    { id: 'demo-m-hike', title: 'Sunday hike', caption: 'Wrong trail, best view.', day: d(-63), place: 'Mt. Tam', fav: false, by: me, photos: ['mountain-hike', 'beach-bike'] },
    { id: 'demo-m-cooking', title: 'Cooking night', caption: 'Your grandmother’s recipe, our version.', day: d(-19), place: 'Home', fav: false, by: leo, photos: ['cooking-together'] },
    { id: 'demo-m-autumn', title: 'Autumn walk', caption: 'Leaves, cold hands, warm coffee.', day: d(-9), place: 'Golden Gate Park', fav: true, by: me, photos: ['autumn-park'] },
    { id: 'demo-m-lights', title: 'Date night downtown', caption: 'You found the street with the lights.', day: d(-2), place: 'Downtown', fav: false, by: leo, photos: ['date-night-lights', 'vintage-camera'] },
  ];
  for (const m of memories) {
    add('memories', { id: m.id, title: m.title, caption: m.caption, happened_on: m.day, place_name: m.place, lat: m.at?.[0] ?? null, lng: m.at?.[1] ?? null, is_favorite: m.fav ? 1 : 0, milestone_id: m.milestone ?? null, created_by: m.by }, m.by, m.day);
    m.photos.forEach((photo, position) => {
      const { width, height } = DEMO_PHOTOS[photo];
      add('memory_media', { id: `${m.id}-${position}`, memory_id: m.id, kind: 'photo', uri: demoPhotoUri(photo), remote_path: null, thumb_uri: null, thumb_remote_path: null, width, height, duration_ms: null, position }, m.by, m.day);
    });
  }

  // Albums.
  add('albums', { id: 'demo-album-travels', title: 'Our travels', cover_memory_id: 'demo-m-santorini', position: 0 }, me);
  add('albums', { id: 'demo-album-home', title: 'Home', cover_memory_id: 'demo-m-apartment', position: 1 }, leo);
  for (const id of ['demo-m-santorini', 'demo-m-tuscany', 'demo-m-bruges', 'demo-m-balloon']) add('album_memories', { id: `demo-album-travels:${id}`, album_id: 'demo-album-travels', memory_id: id }, me);
  for (const id of ['demo-m-apartment', 'demo-m-cooking']) add('album_memories', { id: `demo-album-home:${id}`, album_id: 'demo-album-home', memory_id: id }, leo);

  // Plans and dreams.
  const at = (offset: number, time: string) => new Date(`${d(offset)}T${time}:00`).toISOString();
  const plans = [
    { id: 'demo-p-dinner', kind: 'date_idea', title: 'Dinner at Café Lune', notes: 'Book the window table, like the first time.', budget_cents: 9000, status: 'planned', planned_for: at(5, '19:30'), place_name: 'Café Lune', by: me },
    { id: 'demo-p-kyoto', kind: 'travel', title: 'Kyoto in spring', notes: 'Cherry blossoms, first week of April. Philosopher’s Path at dawn.', budget_cents: 350000, status: 'planned', planned_for: at(130, '09:00'), place_name: 'Kyoto', by: leo },
    { id: 'demo-p-stars', kind: 'date_idea', title: 'Stargazing at Point Reyes', notes: 'Blanket, thermos, the app for constellations.', budget_cents: 0, status: 'idea', planned_for: null, place_name: 'Point Reyes', by: leo },
    { id: 'demo-p-salsa', kind: 'bucket', title: 'Learn to dance salsa', notes: null, budget_cents: null, status: 'idea', planned_for: null, place_name: null, by: me },
    { id: 'demo-p-northern', kind: 'bucket', title: 'See the northern lights', notes: 'Tromsø, some winter.', budget_cents: null, status: 'idea', planned_for: null, place_name: 'Tromsø', by: leo },
    { id: 'demo-p-camera', kind: 'wishlist', title: 'A film camera for Leo', notes: 'The silver one from the shop on Valencia.', budget_cents: 18000, status: 'idea', planned_for: null, place_name: null, by: me },
    { id: 'demo-p-home', kind: 'goal', title: 'Save for our first home', notes: null, budget_cents: 4000000, status: 'idea', planned_for: at(400, '12:00'), place_name: null, by: me },
  ];
  for (const p of plans) {
    const { by, ...row } = p;
    add('plans', { ...row, currency: 'USD', link: null, memory_id: null, created_by: by }, by, d(-20));
  }
  add('plan_votes', { id: `demo-p-dinner:${me}`, plan_id: 'demo-p-dinner', member_id: me, vote: 'love' }, me);
  add('plan_votes', { id: `demo-p-dinner:${leo}`, plan_id: 'demo-p-dinner', member_id: leo, vote: 'love' }, leo);
  add('plan_votes', { id: `demo-p-kyoto:${leo}`, plan_id: 'demo-p-kyoto', member_id: leo, vote: 'love' }, leo);
  add('plan_votes', { id: `demo-p-stars:${me}`, plan_id: 'demo-p-stars', member_id: me, vote: 'maybe' }, me);

  // Daily questions: yesterday both answered (revealed); today Leo answered, so answering reveals his.
  const yesterday = d(-1);
  add('answers', { id: `daily:${yesterday}:${me}`, gate: `daily:${yesterday}`, kind: 'daily', prompt_id: questions.yesterday, member_id: me, value: 'The way you hum while you cook, every single time.' }, me, yesterday);
  add('answers', { id: `daily:${yesterday}:${leo}`, gate: `daily:${yesterday}`, kind: 'daily', prompt_id: questions.yesterday, member_id: leo, value: 'How you always save me the last bite, even when it’s your favorite.' }, leo, yesterday);
  add('answers', { id: `daily:${day0}:${leo}`, gate: `daily:${day0}`, kind: 'daily', prompt_id: questions.today, member_id: leo, value: 'Honestly? Our Sunday mornings. Coffee, no plans, just us.' }, leo);
  add('answer_reactions', { id: `daily:${yesterday}:${leo}`, gate: `daily:${yesterday}`, member_id: leo, emoji: '🥹' }, leo, yesterday);
  const lastWeek = isoWeek(new Date(today.getTime() - 7 * 86_400_000));
  add('answers', { id: `checkin:${lastWeek}:${me}`, gate: `checkin:${lastWeek}`, kind: 'checkin', prompt_id: 'checkin', member_id: me, value: JSON.stringify({ mood: 4, appreciated: 'You picked me up after my late shift.', need: 'A slow weekend, just us.', hope: 'Finally booking Kyoto.' }) }, me, d(-6));
  add('answers', { id: `checkin:${lastWeek}:${leo}`, gate: `checkin:${lastWeek}`, kind: 'checkin', prompt_id: 'checkin', member_id: leo, value: JSON.stringify({ mood: 5, appreciated: 'The note you left in my bag.', need: 'More walks after dinner.', hope: 'Cooking the pasta from Tuscany again.' }) }, leo, d(-6));

  // A challenge three days in, both keeping up.
  add('challenge_runs', { id: 'demo-run-appreciation', challenge_id: 'appreciation-7', started_on: d(-2), status: 'active' }, me, d(-2));
  for (const [dayNo, offset] of [[1, -2], [2, -1], [3, 0]] as const) {
    add('challenge_days', { id: `demo-run-appreciation:${dayNo}:${me}`, run_id: 'demo-run-appreciation', day: dayNo, member_id: me, done_at: stamp(d(offset), '20:00'), note: null }, me, d(offset));
    if (dayNo < 3) add('challenge_days', { id: `demo-run-appreciation:${dayNo}:${leo}`, run_id: 'demo-run-appreciation', day: dayNo, member_id: leo, done_at: stamp(d(offset), '21:00'), note: null }, leo, d(offset));
  }

  // Love notes and a pulse.
  add('notes', { id: 'demo-n-morning', kind: 'good_morning', theme: 'roses', body: 'Good morning, you. I already miss the version of today where we stayed in bed.', media: null, media_remote_path: null, deliver_at: null, to_member: me }, leo, d(0));
  add('notes', { id: 'demo-n-letter', kind: 'note', body: 'Thank you for last night. You made an ordinary Tuesday feel like a little holiday.', media: null, media_remote_path: null, deliver_at: null, to_member: leo }, me, d(-3));
  add('notes', { id: 'demo-n-photo', kind: 'photo', theme: 'sky', body: 'Found this from the hike. Look at us pretending we knew the way.', media: demoPhotoUri('mountain-hike'), media_remote_path: null, deliver_at: null, to_member: me }, leo, d(-6));
  add('notes', { id: 'demo-n-pulse', kind: 'pulse', body: null, media: null, media_remote_path: null, deliver_at: null, to_member: me }, leo, d(0));
  // Hearts from the heart lamp over this month and last (the lamp's "Hearts this month": sent and received in each). Days are counted
  // from the start of each month (this month's never later than today), so the counts read the same on any day of the year.
  const monthDay = (monthsBack: number, dayNo: number) => {
    const first = new Date(today.getFullYear(), today.getMonth() - monthsBack, dayNo);
    return localDay(monthsBack === 0 && first > today ? today : first);
  };
  const hearts: [from: string, day: string][] = [
    [leo, monthDay(0, 1)], [me, monthDay(0, 3)], [leo, monthDay(0, 6)], [me, monthDay(0, 8)], [leo, monthDay(0, 11)], [leo, monthDay(0, 14)],
    [me, monthDay(0, 16)], [leo, monthDay(0, 18)],
    [leo, monthDay(1, 2)], [me, monthDay(1, 5)], [leo, monthDay(1, 9)], [me, monthDay(1, 13)], [leo, monthDay(1, 20)], [leo, monthDay(1, 27)],
  ];
  hearts.forEach(([from, day], i) => {
    const id = `demo-n-heart-${i}`;
    add('notes', { id, kind: 'pulse', body: null, media: null, media_remote_path: null, deliver_at: null, to_member: from === me ? leo : me }, from, day);
    add('note_reads', { id: `${id}:${from === me ? leo : me}`, note_id: id, member_id: from === me ? leo : me, read_at: stamp(day, '20:00') }, from === me ? leo : me, day);
  });
  add('notes', { id: 'demo-n-later', kind: 'note', body: 'Happy almost-weekend. Dinner’s on me.', media: null, media_remote_path: null, deliver_at: at(2, '17:00'), to_member: leo }, me, d(0));
  add('note_reads', { id: `demo-n-letter:${leo}`, note_id: 'demo-n-letter', member_id: leo, read_at: stamp(d(-3), '22:00') }, leo, d(-3));
  add('note_reactions', { id: `demo-n-letter:${leo}`, note_id: 'demo-n-letter', member_id: leo, emoji: '❤️' }, leo, d(-3));

  // An Open-When letter from Leo, and a time capsule for the fifth anniversary.
  add('capsules', { id: 'demo-ow-miss', kind: 'open_when', title: 'Open when you miss me', condition: 'miss_me', unlock_at: null, for_member: me, cover: null, cover_remote_path: null }, leo, d(-30));
  add('capsule_items', { id: 'demo-ow-miss-letter', capsule_id: 'demo-ow-miss', kind: 'letter', body: 'If you’re reading this, I’m probably on a plane or stuck in a meeting. Close your eyes: it’s Sunday, the coffee is warm, and I’m stealing the blanket. I’ll be home soon.', media: null, media_remote_path: null }, leo, d(-30));
  const fifth = addMonths(start, 60);
  add('capsules', { id: 'demo-cap-five', kind: 'capsule', title: 'Our 5th anniversary', condition: JSON.stringify({ items: { [me]: 1, [leo]: 2 } }), unlock_at: new Date(`${fifth}T09:00:00`).toISOString(), for_member: null, cover: demoPhotoUri('cover-bench-sunset'), cover_remote_path: null }, me, d(-12));
  add('capsule_items', { id: 'demo-cap-five-mia', capsule_id: 'demo-cap-five', kind: 'letter', body: 'Dear us, five years in. I hope we still clap for sunsets.', media: null, media_remote_path: null }, me, d(-12));

  // The visit planner (migration v12): Leo's trip to San Francisco is booked, Mia's to Lisbon isn't yet, and the last visit is behind them.
  const visit = (id: string, by: string, row: Record<string, unknown>, madeOn: number) =>
    add('visit_plans', { id, created_by: by, ends_on: null, from_place: null, to_place: null, flight_notes: null, cost_cents: null, currency: null, cost_label: null, note: null, booked: 0, ...row }, by, d(madeOn));
  visit('demo-v-last', leo, { starts_on: d(-40), ends_on: lastTogether, traveler: 'creator', from_place: 'Lisbon', to_place: 'San Francisco', cost_cents: 72000, currency: 'USD', cost_label: 'Flights', note: 'Eight days of Sundays.', booked: 1 }, -75);
  visit('demo-v-next', leo, { starts_on: d(9), ends_on: d(16), traveler: 'creator', from_place: 'Lisbon', to_place: 'San Francisco', flight_notes: 'TP 237, lands 4:40 PM at SFO', cost_cents: 64000, currency: 'USD', cost_label: 'Flights', note: 'Pick him up at the airport with a sign.', booked: 1 }, -20);
  visit('demo-v-spring', me, { starts_on: d(96), ends_on: d(103), traveler: 'creator', from_place: 'San Francisco', to_place: 'Lisbon', cost_cents: 88000, currency: 'USD', cost_label: 'Flights', note: 'Check the long weekend in April.', booked: 0 }, -6);

  // Mia's private space (this phone only).
  const entry = (id: string, kind: string, title: string | null, body: string, mood: number | null, offset: number) =>
    local.push({ table: 'journal_entries', row: { id, kind, title, body, mood, prompt_id: null, created_at: stamp(d(offset), '21:30'), updated_at: stamp(d(offset), '21:30') } });
  entry('demo-j-1', 'gratitude', null, 'Three things I’m grateful for\n1. Leo’s terrible puns\n2. The first cold morning of autumn\n3. Finishing the big project', 4, -1);
  entry('demo-j-2', 'entry', 'A slow Sunday', 'We didn’t plan anything and it was perfect. I want more days like this.', 5, -8);
  entry('demo-j-3', 'reflection', 'What I want to say more often', 'That I notice. The coffee, the lights on the porch, the way he waits up.', 4, -15);
  [4, 3, 4, 5, 3, 4, 4, 5, 4, 5].forEach((mood, i) => {
    const date = d(-9 + i);
    local.push({ table: 'moods', row: { id: date, date, mood, note: null, created_at: stamp(date, '20:00'), updated_at: stamp(date, '20:00') } });
  });

  return { shared, local };
}
