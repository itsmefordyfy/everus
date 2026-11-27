import type { SQLiteDatabase } from 'expo-sqlite';

import { getDb } from '@/db/init';
import { LIVE } from '@/db/read';
import { SYNCED_TABLES } from '@/db/sync-tables';
import { runInTransaction } from '@/db/transaction';
import { applyRemoteRowInTransaction } from '@/db/write';
import { notifyDataChanged } from '@/lib/data-changed';
import { myMemberId, setMemberId } from '@/lib/member';
import { currentUserId, ensureIdentity, forgetIdentity, hasSavedIdentity } from '@/lib/supabase';

import { buildInviteUrl, parseInviteCode } from '../lib/codes';
import { readCoupleState, refreshCoupleSnapshot, saveCoupleState } from '../lib/couple-store';
import { coupleStateFrom, SOLO, type CoupleState, type Partner } from '../lib/state';
import { enqueueAllShared, leaveCoupleLocally, resetCursor } from '../sync/engine';
import { forgetMediaStates } from '../sync/media';
import { requestSync } from '../sync/status';
import { coupleErrorFrom, coupleServer } from './couple-api';
import { CoupleError, type CoupleServer, type InviteKind, type InvitePreview } from './protocol';

/**
 * Linking two phones (spec "Identity and linking"). One partner shows a QR (`createInvite`), the other
 * scans it, sees "Connect with <name>?" (`previewInvite`) and connects (`acceptInvite`). The phone that
 * showed the code learns it on its next `refreshCoupleState` (the Connect screen polls it while the code
 * is shown; `CoupleSync` also checks on every return to the app).
 *
 * On linking, each phone's whole shared story goes into the couple (merge: nothing overwritten; where
 * both phones have the same row, e.g. the couple profile, the second phone keeps the first one's and
 * saves its own as a conflict, so the app can ask which to keep). A **reconnect** (the partner's new
 * phone) takes back the member id the couple knows: this phone's rows are re-keyed to it and its own
 * per-person rows yield to the couple's copies, so the story comes back as it was.
 */

export type LinkDeps = {
  server: CoupleServer;
  db: SQLiteDatabase;
  ensureIdentity: () => Promise<string>;
  currentUserId: () => Promise<string | null>;
  hasSavedIdentity: () => Promise<boolean>;
  forgetIdentity: () => Promise<void>;
  now: () => Date;
};

function resolve(deps: Partial<LinkDeps> = {}): LinkDeps {
  return {
    server: deps.server ?? coupleServer,
    db: deps.db ?? getDb(),
    ensureIdentity: deps.ensureIdentity ?? ensureIdentity,
    currentUserId: deps.currentUserId ?? currentUserId,
    hasSavedIdentity: deps.hasSavedIdentity ?? hasSavedIdentity,
    forgetIdentity: deps.forgetIdentity ?? forgetIdentity,
    now: deps.now ?? (() => new Date()),
  };
}

async function identity(deps: LinkDeps): Promise<string> {
  try {
    return await deps.ensureIdentity();
  } catch (error) {
    throw coupleErrorFrom(error);
  }
}

/** Older than any real write: a row stamped with it yields to the couple's copy, and is still sent when the couple has none. */
const EPOCH = '1970-01-01T00:00:00.000Z';

/** My name as the partner will see it: my own `people` row (made in onboarding). */
async function myName(db: SQLiteDatabase): Promise<string | null> {
  const row = await db.getFirstAsync<{ display_name: string | null }>(`SELECT display_name FROM people WHERE id = ? AND ${LIVE}`, myMemberId());
  const name = row?.display_name?.trim();
  return name ? name.slice(0, 60) : null;
}

export type Invite = { code: string; url: string; expiresAt: string; kind: InviteKind };

/**
 * A fresh code to show as a QR (`url`). `kind` 'reconnect' is for a partner's new phone (only while
 * linked). Codes last 10 minutes; the Connect screen asks for a new one before that (`msUntilRenewal`).
 */
export async function createInvite(kind: InviteKind = 'link', deps?: Partial<LinkDeps>): Promise<Invite> {
  const resolved = resolve(deps);
  await identity(resolved);
  const name = await myName(resolved.db);
  if (!name) throw new CoupleError('bad_name');
  const invite = await resolved.server.createInvite(kind, myMemberId(), name);
  return { ...invite, url: buildInviteUrl(invite.code) };
}

/** Who a scanned code is from ("Connect with <name>?"); null for a code that's unknown, used or expired. */
export async function previewInvite(scanned: string, deps?: Partial<LinkDeps>): Promise<InvitePreview | null> {
  const code = parseInviteCode(scanned);
  if (!code) throw new CoupleError('invalid_code');
  const resolved = resolve(deps);
  await identity(resolved);
  return resolved.server.invitePreview(code);
}

export type LinkResult = { coupleId: string; partner: Partner | null; reconnected: boolean };

/** Connects with a scanned code, then brings this phone into the couple (see `adoptCouple`). */
export async function acceptInvite(scanned: string, deps?: Partial<LinkDeps>): Promise<LinkResult> {
  const code = parseInviteCode(scanned);
  if (!code) throw new CoupleError('invalid_code');
  const resolved = resolve(deps);
  await identity(resolved);
  const name = await myName(resolved.db);
  const answer = await resolved.server.acceptInvite(code, myMemberId(), name);
  const reconnected = answer.memberId !== myMemberId();
  await adoptCouple({ coupleId: answer.coupleId, memberId: answer.memberId, partner: answer.partner, plusUntil: null, aiUntil: null }, resolved);
  return { coupleId: answer.coupleId, partner: answer.partner, reconnected };
}

/**
 * Rows of mine that the couple may already hold (my `people` row, composite per-person ids) are
 * stamped as oldest after a reconnect: the couple's copies (from my lost phone) win, and anything the
 * couple lacks is still sent.
 */
async function yieldToCouple(db: SQLiteDatabase, memberId: string): Promise<void> {
  await runInTransaction(db, async () => {
    for (const { name } of SYNCED_TABLES) {
      const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${name} WHERE instr(id, ?) > 0`, memberId);
      for (const { id } of rows) {
        if (id.split(':').includes(memberId)) await db.runAsync(`UPDATE ${name} SET updated_at = ? WHERE id = ?`, EPOCH, id);
      }
    }
  });
}

type Membership = { coupleId: string; memberId: string; partner: Partner | null; plusUntil: string | null; aiUntil: string | null };

/** Makes this phone a member of `coupleId`: member id, the whole story queued, the partner's person, the saved state, then a sync. */
async function adoptCouple(membership: Membership, deps: LinkDeps): Promise<void> {
  const { db } = deps;
  if (membership.memberId !== myMemberId()) {
    await setMemberId(membership.memberId, db);
    await yieldToCouple(db, membership.memberId);
  }
  const now = deps.now().toISOString();
  const partner = membership.partner;
  await runInTransaction(db, async () => {
    await enqueueAllShared(db, membership.memberId, now);
    await resetCursor(db);
    await forgetMediaStates(db);
    if (partner) {
      const known = await db.getFirstAsync('SELECT 1 FROM people WHERE id = ?', partner.memberId);
      // A placeholder until the partner's own row arrives (theirs is newer, so it replaces this).
      if (!known) await applyRemoteRowInTransaction(db, 'people', { id: partner.memberId, display_name: partner.name, created_at: EPOCH, updated_at: EPOCH, updated_by: partner.memberId, deleted_at: null });
    }
  });
  saveCoupleState(partner ? { status: 'linked', coupleId: membership.coupleId, partner, plusUntil: membership.plusUntil, aiUntil: membership.aiUntil } : SOLO);
  refreshCoupleSnapshot();
  notifyDataChanged();
  requestSync();
}

/**
 * Asks the server what this phone is now: linked (the partner scanned my code; a reinstall whose
 * Keychain identity is still in a couple), unlinked by the partner, or unchanged. Returns the saved
 * state, or null while it can't be known yet (an identity to restore, but offline).
 */
export async function refreshCoupleState(deps?: Partial<LinkDeps>): Promise<CoupleState | null> {
  const resolved = resolve(deps);
  const stored = readCoupleState();
  const userId = await resolved.currentUserId();
  if (!userId) {
    // Never had an identity: solo for sure. One that can't be restored now: don't conclude yet.
    if (!stored && !(await resolved.hasSavedIdentity())) saveCoupleState(SOLO);
    return readCoupleState();
  }
  const server = await resolved.server.state();
  const next = coupleStateFrom(server);
  if (next.status === 'solo') {
    if (stored?.status === 'linked') await leaveCoupleLocally(resolved.db);
    saveCoupleState(SOLO);
    return SOLO;
  }
  if (stored?.status !== 'linked' || stored.coupleId !== next.coupleId) {
    if (stored?.status === 'linked') await leaveCoupleLocally(resolved.db);
    await adoptCouple({ coupleId: next.coupleId ?? '', memberId: server.memberId ?? myMemberId(), partner: next.partner, plusUntil: next.plusUntil, aiUntil: next.aiUntil }, resolved);
    return readCoupleState();
  }
  if (server.memberId && server.memberId !== myMemberId()) {
    await setMemberId(server.memberId, resolved.db);
    refreshCoupleSnapshot();
  }
  saveCoupleState(next);
  return next;
}

/**
 * Ends the couple for both (spec "Unlink"): the server deletes the couple's copy; this phone keeps every
 * row as its archive, with nothing left to push and the cursor forgotten. Offline it throws
 * (`network`) and nothing changes.
 */
export async function unlink(deps?: Partial<LinkDeps>): Promise<void> {
  const resolved = resolve(deps);
  if (await resolved.currentUserId()) await resolved.server.unlink();
  await leaveCoupleLocally(resolved.db);
  saveCoupleState(SOLO);
  notifyDataChanged();
}

/**
 * Stub until the server route (`api/couple` `delete_everything`, Task 11) exists: deletes this phone's
 * couple data on the server (`everus_delete_me`: the couple and its rows, this identity's codes), forgets
 * the identity and makes the phone solo. It does NOT delete the files in the bucket or the anonymous
 * user (the route's job), nor this phone's own rows (the screen that calls it decides).
 */
export async function deleteEverything(deps?: Partial<LinkDeps>): Promise<void> {
  const resolved = resolve(deps);
  if (await resolved.currentUserId()) await resolved.server.deleteMe();
  await leaveCoupleLocally(resolved.db);
  saveCoupleState(SOLO);
  await resolved.forgetIdentity();
  notifyDataChanged();
}
