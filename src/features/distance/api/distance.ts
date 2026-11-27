import type { SQLiteDatabase } from 'expo-sqlite';

import { liveRow } from '@/db/read';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { writeRows, type RowWrite, type WriteContext } from '@/db/write';
import { myMemberId } from '@/lib/member';

import { isValidTimeZone } from '../lib/zones';

export type DistanceSettings = {
  apart: boolean;
  /** The last day they were together. */
  apartSince: string | null;
  nextVisit: string | null;
  nextVisitNote: string | null;
};

export type MyPlace = {
  city: string | null;
  /** The phone's IANA time zone; left as it was when null. */
  timeZone: string | null;
};

const cleanText = (value: string | null | undefined): string | null => {
  const text = value?.trim();
  return text ? text : null;
};

/**
 * Saves the "We're apart" settings on the couple's shared profile row, and my city and time zone on my own person row,
 * in one go. The person row is only touched when it exists (onboarding makes it, with the name it can't be without).
 * Returns false when my row is missing, so the screen can say so.
 */
export async function saveDistance(settings: DistanceSettings, place: MyPlace | null, context?: WriteContext): Promise<boolean> {
  const writes: RowWrite[] = [
    {
      table: 'couple_profile',
      row: {
        id: COUPLE_PROFILE_ID,
        apart: settings.apart ? 1 : 0,
        apart_since: settings.apartSince,
        next_visit: settings.nextVisit,
        next_visit_note: cleanText(settings.nextVisitNote),
      },
    },
  ];
  let hasMyRow = true;
  if (place) {
    const id = context?.memberId ?? myMemberId();
    hasMyRow = !!(await liveRow('people', id, context?.db));
    if (hasMyRow) {
      const row: Record<string, unknown> = { id, city: cleanText(place.city) };
      if (place.timeZone && isValidTimeZone(place.timeZone)) row.time_zone = place.timeZone;
      writes.push({ table: 'people', row });
    }
  }
  await writeRows(writes, context);
  return hasMyRow;
}

/**
 * Keeps my row's time zone equal to the phone's, so the partner's clock follows me when I travel. Writes only when it
 * differs (a write syncs), and only if my row exists. Returns whether it wrote.
 */
export async function syncMyTimeZone(zone: string, db: SQLiteDatabase, context?: WriteContext): Promise<boolean> {
  if (!isValidTimeZone(zone)) return false;
  const id = context?.memberId ?? myMemberId();
  const mine = await liveRow('people', id, db);
  if (!mine || mine.time_zone === zone) return false;
  await writeRows([{ table: 'people', row: { id, time_zone: zone } }], { ...context, db });
  return true;
}

/**
 * The visit day has come and gone: that day becomes "the last time together", the countdown clears, and the next time can
 * be set. Returns false when there was no visit day to turn into one.
 */
export async function finishVisit(db: SQLiteDatabase, context?: WriteContext): Promise<boolean> {
  const profile = await liveRow('couple_profile', COUPLE_PROFILE_ID, db);
  if (!profile?.next_visit) return false;
  await writeRows([{ table: 'couple_profile', row: { id: COUPLE_PROFILE_ID, apart_since: profile.next_visit, next_visit: null, next_visit_note: null } }], { ...context, db });
  return true;
}
