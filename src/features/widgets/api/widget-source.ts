import type { SQLiteDatabase } from 'expo-sqlite';

import { questionFor } from '@/features/connect';
import { ensureLocalMedia } from '@/features/couple';
import { LIVE } from '@/db/read';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { localDay } from '@/lib/dates';
import { FELT_KEY } from '@/lib/heart';
import { kvGet } from '@/lib/kv';
import { myMemberId } from '@/lib/member';
import { routeText } from '@/lib/next-visit';

import { timelineDays, type WidgetSource } from '../lib/widget-data';

/**
 * Everything the widgets show, read from this phone's database: the couple profile (start date, title, cover),
 * both names (the `people` rows: mine is my member id, the partner's is the other one, before and after
 * linking) the daily question for each day of the coming week (the same rotation on both phones; never
 * an answer), the planned dates still to come, how many love notes are unread, the partner's latest heart (for the lamp widget), and the visits behind the Next visit widget. `photoFor` turns the cover's file into one the widget process may read.
 */
export async function readWidgetSource(db: SQLiteDatabase, now: Date, photoFor: (uri: string | null) => Promise<string | null>): Promise<WidgetSource> {
  const profile = await db.getFirstAsync<{ start_date: string | null; couple_title: string | null; cover_photo: string | null; apart: number; next_visit: string | null; next_visit_note: string | null }>(
    `SELECT start_date, couple_title, cover_photo, apart, next_visit, next_visit_note FROM couple_profile WHERE id = ? AND ${LIVE}`,
    COUPLE_PROFILE_ID,
  );
  const me = myMemberId();
  const people = await db.getAllAsync<{ id: string; display_name: string }>(`SELECT id, display_name FROM people WHERE ${LIVE} ORDER BY created_at, id`);
  const mine = people.find((person) => person.id === me) ?? null;
  const partner = people.find((person) => person.id !== me) ?? null;

  // A cover the partner set may not be downloaded yet: fetched once here (then kept), else no photo.
  const cover = profile ? await ensureLocalMedia('couple_profile', COUPLE_PROFILE_ID, 'cover_photo', { db }).catch(() => null) : null;

  const questions: Record<string, string> = {};
  for (const day of timelineDays(now)) {
    const text = questionFor(day)?.text;
    if (text) questions[day] = text;
  }

  // Planned dates still to come (the widget picks the first one not yet passed on the day it shows), earliest first.
  const planRows = await db.getAllAsync<{ title: string; planned_for: string }>(
    `SELECT title, planned_for FROM plans WHERE ${LIVE} AND status = 'planned' AND planned_for IS NOT NULL ORDER BY planned_for LIMIT 30`,
  );
  const today = localDay(now);
  const plans = planRows.flatMap((row) => {
    const at = new Date(row.planned_for);
    const day = Number.isNaN(at.getTime()) ? null : localDay(at);
    return day && day >= today && row.title.trim() ? [{ title: row.title.trim(), day }] : [];
  });

  // Love notes sent to me that I haven't read (delivered ones only; a heart is a pulse, counted separately), and the partner's latest heart.
  const nowIso = now.toISOString();
  const received = await db.getAllAsync<{ id: string; kind: string; updated_by: string | null; created_at: string; deliver_at: string | null }>(
    `SELECT id, kind, updated_by, created_at, deliver_at FROM notes WHERE ${LIVE} AND (deliver_at IS NULL OR deliver_at <= ?) AND (updated_by IS NOT NULL AND updated_by <> ?) ORDER BY COALESCE(deliver_at, created_at) DESC`,
    nowIso,
    me,
  );
  const read = new Set((await db.getAllAsync<{ note_id: string }>(`SELECT note_id FROM note_reads WHERE member_id = ? AND ${LIVE}`, me)).map((row) => row.note_id));
  const unreadNotes = received.filter((note) => note.kind !== 'pulse' && !read.has(note.id)).length;
  const pulse = received.find((note) => note.kind === 'pulse') ?? null;
  const heartAt = pulse ? Date.parse(pulse.deliver_at ?? pulse.created_at) : NaN;

  // Long distance: the visits the countdown can be for. Only while "We're apart" is on, like Home's card.
  const apart = profile?.apart === 1;
  const visitRows = apart
    ? await db.getAllAsync<{ id: string; starts_on: string; ends_on: string | null; booked: number; from_place: string | null; to_place: string | null }>(
        `SELECT id, starts_on, ends_on, booked, from_place, to_place FROM visit_plans WHERE ${LIVE} ORDER BY starts_on LIMIT 50`,
      )
    : [];

  return {
    startDate: profile?.start_date ?? null,
    coupleTitle: profile?.couple_title ?? null,
    myName: mine?.display_name ?? null,
    partnerName: partner?.display_name ?? null,
    photo: await photoFor(cover),
    questions,
    plans,
    unreadNotes,
    heart: pulse && Number.isFinite(heartAt) ? { id: pulse.id, at: heartAt } : null,
    heartFelt: kvGet(FELT_KEY),
    visits: {
      free: apart ? (profile?.next_visit ?? null) : null,
      freeNote: apart ? (profile?.next_visit_note?.trim() || null) : null,
      plans: visitRows.map((row) => ({ id: row.id, starts_on: row.starts_on, ends_on: row.ends_on, booked: row.booked === 1 ? 1 : 0, route: routeText(row) })),
    },
  };
}
