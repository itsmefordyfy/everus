/**
 * "Hearts this month" (EverUs Pro `lamp_styles`, owner's list 2026-11-25): how many hearts you sent and received in the
 * calendar month and in the one before it, counted from the pulse notes already on this phone (a heart is a `pulse` note: the
 * lamp sends one when the partner's lamp is closed, and "Thinking of you" is the same one). Months run in the phone's own time
 * zone. No table of its own. Pure.
 */

export type HeartRow = {
  kind: string;
  updated_by?: string | null;
  deleted_at: string | null;
  created_at: string;
  deliver_at: string | null;
};

export type HeartCount = { sent: number; received: number };
export type HeartsByMonth = { thisMonth: HeartCount; lastMonth: HeartCount };

/** The local start of the calendar month `offset` months from `now` (0: this one, -1: the last, 1: the next). */
export function monthStart(now: Date, offset: number): number {
  return new Date(now.getFullYear(), now.getMonth() + offset, 1).getTime();
}

/**
 * Counts the pulses in `rows` by who sent them (`mine` says whether a row is mine) in this month and the last, by the time it
 * reached the other person (`deliver_at`, else when it was written). Deleted rows and other kinds are skipped, and so is a
 * time that can't be read or lies outside the two months.
 */
export function heartsByMonth(rows: readonly HeartRow[], mine: (row: HeartRow) => boolean, now: Date): HeartsByMonth {
  const lastStart = monthStart(now, -1);
  const thisStart = monthStart(now, 0);
  const nextStart = monthStart(now, 1);
  const result: HeartsByMonth = { thisMonth: { sent: 0, received: 0 }, lastMonth: { sent: 0, received: 0 } };
  for (const row of rows) {
    if (row.kind !== 'pulse' || row.deleted_at !== null) continue;
    const at = Date.parse(row.deliver_at ?? row.created_at);
    if (!Number.isFinite(at) || at < lastStart || at >= nextStart) continue;
    const bucket = at >= thisStart ? result.thisMonth : result.lastMonth;
    if (mine(row)) bucket.sent += 1;
    else bucket.received += 1;
  }
  return result;
}

/** Whether there is anything to show (no hearts in either month reads as an invitation, not a row of zeros). */
export function hasHearts(counts: HeartsByMonth): boolean {
  return counts.thisMonth.sent + counts.thisMonth.received + counts.lastMonth.sent + counts.lastMonth.received > 0;
}
