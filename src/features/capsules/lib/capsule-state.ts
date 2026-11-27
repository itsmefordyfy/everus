import type { CapsuleItemRow, CapsuleOpenRow, CapsuleRow } from '@/db/schema';

/**
 * Where a capsule or an Open-When letter stands for this phone, from its rows and the time. Pure.
 *
 * Time capsules (`kind 'capsule'`): locked until `unlock_at`. The server hides every item from the partner of the one
 * who wrote it until then (`everus_can_see`), so a locked capsule on this phone holds only this person's own items;
 * how many the partner added is known only from the tally both phones keep on the capsule row (`condition`, below).
 * Once `unlock_at` passes it's ready, and each person opens it (a `capsule_opens` row `<capsuleId>:<member>`).
 *
 * Open-When letters (`kind 'open_when'`): no `unlock_at` (so the server shows their items at once), written for
 * `for_member`; the seal is the ceremony, not a lock. Opened when that person's `capsule_opens` row exists.
 */

export type CapsuleLock = 'locked' | 'ready' | 'opened';

export function openId(capsuleId: string, member: string): string {
  return `${capsuleId}:${member}`;
}

function time(value: string | null): number | null {
  const ms = value ? Date.parse(value) : NaN;
  return Number.isFinite(ms) ? ms : null;
}

/** A time capsule's state for `me`. A capsule with no (or an unreadable) unlock time is open now. */
export function capsuleLock(capsule: Pick<CapsuleRow, 'id' | 'unlock_at'>, opens: readonly Pick<CapsuleOpenRow, 'id' | 'deleted_at'>[], me: string, now: Date): CapsuleLock {
  const at = time(capsule.unlock_at);
  if (at !== null && at > now.getTime()) return 'locked';
  const mine = openId(capsule.id, me);
  return opens.some((open) => open.id === mine && open.deleted_at === null) ? 'opened' : 'ready';
}

/** Milliseconds until it unlocks (0 once it has). */
export function msUntilUnlock(capsule: Pick<CapsuleRow, 'unlock_at'>, now: Date): number {
  const at = time(capsule.unlock_at);
  return at === null ? 0 : Math.max(0, at - now.getTime());
}

export type Countdown = { days: number; hours: number; minutes: number };

/** Whole days, hours and minutes left, rounding the minutes up so "0 minutes" only shows when it's open. */
export function countdown(ms: number): Countdown {
  if (ms <= 0) return { days: 0, hours: 0, minutes: 0 };
  const totalMinutes = Math.ceil(ms / 60_000);
  return { days: Math.floor(totalMinutes / 1440), hours: Math.floor((totalMinutes % 1440) / 60), minutes: totalMinutes % 60 };
}

export type OpenWhenState = { opened: boolean; openedAt: string | null };

/** An Open-When letter is opened once its reader (`for_member`) has an open row. */
export function openWhenState(letter: Pick<CapsuleRow, 'id' | 'for_member'>, opens: readonly Pick<CapsuleOpenRow, 'id' | 'opened_at' | 'deleted_at'>[]): OpenWhenState {
  if (!letter.for_member) return { opened: false, openedAt: null };
  const id = openId(letter.id, letter.for_member);
  const open = opens.find((row) => row.id === id && row.deleted_at === null);
  return open ? { opened: true, openedAt: open.opened_at } : { opened: false, openedAt: null };
}

/**
 * Who wrote an Open-When letter: not its reader. Capsule rows can be edited by either person, so `updated_by` isn't
 * the writer; the letter's own items are (only their author writes them).
 */
export function openWhenWriter(letter: Pick<CapsuleRow, 'for_member' | 'updated_by'>, items: readonly Pick<CapsuleItemRow, 'updated_by'>[], me: string): string | null {
  const author = items.find((item) => item.updated_by)?.updated_by;
  if (author) return author;
  if (letter.for_member && letter.for_member !== me) return me;
  return letter.updated_by;
}

// ——— The tally: how many items each person sealed in a time capsule ———

/**
 * `capsules.condition` is the Open-When condition key for letters; on a time capsule (which has no condition) it holds
 * `{"items":{"<member>":<count>}}`, so each phone can say how many items the other sealed in without seeing them.
 * Each person only ever writes their own count (when adding or removing their items), so a lost race corrects itself
 * on that person's next change.
 */
export type Tally = Record<string, number>;

export function parseTally(condition: string | null): Tally {
  if (!condition) return {};
  try {
    const value: unknown = JSON.parse(condition);
    const items = typeof value === 'object' && value !== null ? (value as { items?: unknown }).items : null;
    if (typeof items !== 'object' || items === null || Array.isArray(items)) return {};
    const tally: Tally = {};
    for (const [member, count] of Object.entries(items)) {
      if (typeof count === 'number' && Number.isInteger(count) && count >= 0) tally[member] = count;
    }
    return tally;
  } catch {
    return {};
  }
}

export function withCount(condition: string | null, member: string, count: number): string {
  return JSON.stringify({ items: { ...parseTally(condition), [member]: Math.max(0, count) } });
}

export type Contributions = {
  /** My items here (all of them are on this phone). */
  mine: number;
  /** The partner's items: those on this phone once it's open, else what their tally says. */
  partner: number;
  /** Partner items the tally promises that haven't arrived yet (still syncing after it opened). */
  partnerPending: number;
};

export function contributions(capsule: Pick<CapsuleRow, 'condition'>, items: readonly Pick<CapsuleItemRow, 'updated_by' | 'deleted_at'>[], me: string): Contributions {
  const live = items.filter((item) => item.deleted_at === null);
  const mine = live.filter((item) => (item.updated_by ?? me) === me).length;
  const partnerHere = live.length - mine;
  const tally = parseTally(capsule.condition);
  const partnerTally = Object.entries(tally)
    .filter(([member]) => member !== me)
    .reduce((sum, [, count]) => sum + count, 0);
  const partner = Math.max(partnerHere, partnerTally);
  return { mine, partner, partnerPending: partner - partnerHere };
}
