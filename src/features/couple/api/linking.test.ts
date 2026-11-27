import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { createTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { writeRow } from '@/db/write';
import { kvSet } from '@/lib/kv';
import { MEMBER_ID_KEY, myMemberId } from '@/lib/member';

import { readCoupleState, resetCoupleSnapshotForTests, saveCoupleState } from '../lib/couple-store';
import { NO_COUPLE, SOLO } from '../lib/state';
import { enqueueAllShared, syncOnce } from '../sync/engine';
import { setSyncRunner } from '../sync/status';
import { FakeCoupleServer } from '../sync/testing/fake-server';
import { acceptInvite, createInvite, refreshCoupleState, unlink, type LinkDeps } from './linking';
import { CoupleError, type CoupleServer } from './protocol';

// The real client is never created in tests (and never reaches the real project).
jest.mock('@/lib/supabase', () => ({
  supabase: null,
  IdentityError: class IdentityError extends Error {},
  ensureIdentity: async () => 'user-1',
  currentUserId: async () => 'user-1',
  hasSavedIdentity: async () => false,
  forgetIdentity: async () => undefined,
}));

const COUPLE = '7c1a1a50-0000-4000-8000-000000000001';
const CODE = 'ab'.repeat(32);
const at = (minute: number) => new Date(Date.UTC(2026, 10, 22, 10, minute)).toISOString();

let db: TestDatabase;
let syncRequests: number;

function fakeServer(overrides: Partial<CoupleServer> = {}): CoupleServer {
  const fail = () => Promise.reject(new Error('not expected in this test'));
  return {
    state: async () => NO_COUPLE,
    createInvite: fail,
    invitePreview: fail,
    acceptInvite: fail,
    push: fail,
    pull: fail,
    unlink: async () => ({ coupleId: COUPLE }),
    setPushToken: fail,
    deleteMe: fail,
    ...overrides,
  };
}

const deps = (server: CoupleServer, extra: Partial<LinkDeps> = {}): Partial<LinkDeps> => ({ server, db, ...extra });
const outbox = () => db.getAllAsync<{ tbl: string; id: string }>('SELECT tbl, id FROM sync_outbox ORDER BY tbl, id');
const row = <T = Record<string, unknown>>(table: string, id: string) => db.getFirstAsync<T>(`SELECT * FROM ${table} WHERE id = ?`, id);

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  resetCoupleSnapshotForTests();
  db = await createTestDatabase();
  syncRequests = 0;
  setSyncRunner(() => {
    syncRequests += 1;
  });
});

afterEach(() => {
  setSyncRunner(null);
  db.close();
});

describe('createInvite', () => {
  test('sends my member id and name, and gives the QR link', async () => {
    await writeRow('people', { id: myMemberId(), display_name: '  Sam  ' }, { db });
    const createInviteCall = jest.fn<CoupleServer['createInvite']>(async () => ({ code: CODE, expiresAt: at(10), kind: 'link' as const }));
    const invite = await createInvite('link', deps(fakeServer({ createInvite: createInviteCall })));
    expect(createInviteCall).toHaveBeenCalledWith('link', myMemberId(), 'Sam');
    expect(invite).toEqual({ code: CODE, expiresAt: at(10), kind: 'link', url: `everus:///link?invite=${CODE}` });
  });

  test('needs my name first', async () => {
    await expect(createInvite('link', deps(fakeServer()))).rejects.toMatchObject({ code: 'bad_name' });
  });
});

describe('acceptInvite', () => {
  test('first link queues the whole story and adds my partner', async () => {
    const me = myMemberId();
    await writeRow('people', { id: me, display_name: 'Sam' }, { db, now: at(1) });
    await writeRow('people', { id: 'someone-before', display_name: 'An old archive' }, { db, now: at(1) });
    await writeRow('memories', { id: 'm1', title: 'Beach', happened_on: '2026-06-01' }, { db, now: at(2) });
    await writeRow('memories', { id: 'm2', title: 'Gone', happened_on: '2026-06-02' }, { db, now: at(2) });
    await db.runAsync("UPDATE memories SET deleted_at = ? WHERE id = 'm2'", at(3));
    await db.runAsync('DELETE FROM sync_outbox');

    const accept = jest.fn<CoupleServer['acceptInvite']>(async () => ({ coupleId: COUPLE, memberId: me, partner: { memberId: 'partner-1', name: 'Alex' } }));
    const result = await acceptInvite(`everus:///link?invite=${CODE}`, deps(fakeServer({ acceptInvite: accept })));

    expect(accept).toHaveBeenCalledWith(CODE, me, 'Sam');
    expect(result).toEqual({ coupleId: COUPLE, partner: { memberId: 'partner-1', name: 'Alex' }, reconnected: false });
    expect(await outbox()).toEqual([
      { tbl: 'memories', id: 'm1' },
      { tbl: 'people', id: me },
    ]);
    expect(await row('people', 'partner-1')).toMatchObject({ display_name: 'Alex', updated_by: 'partner-1' });
    expect(readCoupleState()).toEqual({ status: 'linked', coupleId: COUPLE, partner: { memberId: 'partner-1', name: 'Alex' }, plusUntil: null, aiUntil: null });
    expect(syncRequests).toBe(1);
  });

  test('a code that is not ours is refused before any call', async () => {
    await expect(acceptInvite('https://example.com', deps(fakeServer()))).rejects.toMatchObject({ code: 'invalid_code' });
  });

  test('reconnect takes back my old member id and lets the couple’s copy win', async () => {
    kvSet(MEMBER_ID_KEY, 'new-phone');
    await writeRow('people', { id: 'new-phone', display_name: 'Sam' }, { db, now: at(30) });
    await writeRow('memories', { id: 'm-new', title: 'Made on the new phone', happened_on: '2026-11-22' }, { db, now: at(31) });

    // The couple still holds Sam's profile from the lost phone.
    const server = new FakeCoupleServer(['old-me', 'partner-1']);
    await server.push('old-me', [{ tbl: 'people', id: 'old-me', data: { display_name: 'Sam', birthday: '1994-02-03', created_at: at(0) }, updated_at: at(0), updated_by: 'old-me', deleted: false }]);

    const accept = async () => ({ coupleId: COUPLE, memberId: 'old-me', partner: { memberId: 'partner-1', name: 'Alex' } });
    const result = await acceptInvite(CODE, deps(fakeServer({ acceptInvite: accept })));
    expect(result.reconnected).toBe(true);
    expect(myMemberId()).toBe('old-me');
    expect(await row('people', 'new-phone')).toBeNull();

    await syncOnce({ db, me: 'old-me', coupleId: COUPLE, server: server.as('old-me') });
    expect(await row('people', 'old-me')).toMatchObject({ display_name: 'Sam', birthday: '1994-02-03' });
    expect(server.row('people', 'old-me')?.data.birthday).toBe('1994-02-03');
    // What the couple didn't have goes up.
    expect(server.row('memories', 'm-new')).toBeDefined();
  });
});

describe('a brand-new phone reconnecting', () => {
  test('starts from nothing and pulls the whole shared story, including the partner’s rows and its own old ones', async () => {
    kvSet(MEMBER_ID_KEY, 'new-phone');
    const server = new FakeCoupleServer(['old-me', 'partner-1']);
    await server.push('old-me', [
      { tbl: 'people', id: 'old-me', data: { display_name: 'Sam', created_at: at(0) }, updated_at: at(0), updated_by: 'old-me', deleted: false },
      { tbl: 'memories', id: 'm-old', data: { title: 'Boracay', happened_on: '2025-03-10', created_at: at(1) }, updated_at: at(1), updated_by: 'old-me', deleted: false },
    ]);
    await server.push('partner-1', [{ tbl: 'memories', id: 'm-partner', data: { title: 'Our first dinner', happened_on: '2025-01-02', created_at: at(2) }, updated_at: at(2), updated_by: 'partner-1', deleted: false }]);

    const accept = async () => ({ coupleId: COUPLE, memberId: 'old-me', partner: { memberId: 'partner-1', name: 'Alex' } });
    await acceptInvite(CODE, deps(fakeServer({ acceptInvite: accept })));
    // Nothing of the story is on this phone yet: the pull below is what brings it back.
    expect(await row('memories', 'm-old')).toBeNull();
    await syncOnce({ db, me: 'old-me', coupleId: COUPLE, server: server.as('old-me') });
    expect(await row('memories', 'm-old')).toMatchObject({ title: 'Boracay' });
    expect(await row('memories', 'm-partner')).toMatchObject({ title: 'Our first dinner' });
    expect(await row('people', 'old-me')).toMatchObject({ display_name: 'Sam' });
  });
});

describe('refreshCoupleState', () => {
  const linkedState = { coupleId: COUPLE, memberId: '', myName: 'Sam', partner: { memberId: 'partner-1', name: 'Alex' }, plusUntil: null, aiUntil: null };

  test('the partner scanned my code: this phone joins too', async () => {
    const me = myMemberId();
    await writeRow('memories', { id: 'm1', title: 'Beach', happened_on: '2026-06-01' }, { db });
    await db.runAsync('DELETE FROM sync_outbox');
    saveCoupleState(SOLO);
    const state = await refreshCoupleState(deps(fakeServer({ state: async () => ({ ...linkedState, memberId: me }) })));
    expect(state).toMatchObject({ status: 'linked', coupleId: COUPLE });
    expect(await outbox()).toEqual([{ tbl: 'memories', id: 'm1' }]);
  });

  test('the partner unlinked: solo, nothing left to push, every row kept', async () => {
    saveCoupleState({ status: 'linked', coupleId: COUPLE, partner: { memberId: 'partner-1', name: 'Alex' }, plusUntil: null, aiUntil: null });
    await writeRow('memories', { id: 'm1', title: 'Beach', happened_on: '2026-06-01' }, { db });
    expect(await refreshCoupleState(deps(fakeServer()))).toEqual(SOLO);
    expect(await outbox()).toEqual([]);
    expect(await row('memories', 'm1')).toMatchObject({ title: 'Beach' });
  });

  test('no identity ever: solo; an identity that can’t be restored yet: not known', async () => {
    expect(await refreshCoupleState(deps(fakeServer(), { currentUserId: async () => null, hasSavedIdentity: async () => false }))).toEqual(SOLO);
    (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
    resetCoupleSnapshotForTests();
    expect(await refreshCoupleState(deps(fakeServer(), { currentUserId: async () => null, hasSavedIdentity: async () => true }))).toBeNull();
  });
});

describe('unlink', () => {
  test('keeps every row and clears what waits to be sent', async () => {
    saveCoupleState({ status: 'linked', coupleId: COUPLE, partner: { memberId: 'partner-1', name: 'Alex' }, plusUntil: null, aiUntil: null });
    await writeRow('memories', { id: 'm1', title: 'Beach', happened_on: '2026-06-01' }, { db });
    const unlinkCall = jest.fn<CoupleServer['unlink']>(async () => ({ coupleId: COUPLE }));
    await unlink(deps(fakeServer({ unlink: unlinkCall })));
    expect(unlinkCall).toHaveBeenCalled();
    expect(readCoupleState()).toEqual(SOLO);
    expect(await outbox()).toEqual([]);
    expect(await row('memories', 'm1')).toMatchObject({ title: 'Beach' });
  });

  test('offline, nothing changes', async () => {
    const linked = { status: 'linked' as const, coupleId: COUPLE, partner: { memberId: 'partner-1', name: 'Alex' }, plusUntil: null, aiUntil: null };
    saveCoupleState(linked);
    await writeRow('memories', { id: 'm1', title: 'Beach', happened_on: '2026-06-01' }, { db });
    await expect(unlink(deps(fakeServer({ unlink: () => Promise.reject(new CoupleError('network')) })))).rejects.toMatchObject({ code: 'network' });
    expect(readCoupleState()).toEqual(linked);
    expect(await outbox()).toEqual([{ tbl: 'memories', id: 'm1' }]);
  });
});

describe('linking two phones that both have a story', () => {
  test('the second phone keeps the couple profile it finds and saves its own as a conflict', async () => {
    const b = await createTestDatabase();
    try {
      const server = new FakeCoupleServer(['a', 'b']);
      await writeRow('couple_profile', { id: 'profile', start_date: '2020-02-14' }, { db, memberId: 'a', now: at(5) });
      await writeRow('couple_profile', { id: 'profile', start_date: '2020-02-15' }, { db: b, memberId: 'b', now: at(1) });
      await enqueueAllShared(db, 'a', at(6));
      await enqueueAllShared(b, 'b', at(6));

      // Alex connected first and synced; Sam's phone learns of the link afterwards.
      await syncOnce({ db: b, me: 'b', coupleId: COUPLE, server: server.as('b') });
      await syncOnce({ db, me: 'a', coupleId: COUPLE, server: server.as('a') });

      expect(await row('couple_profile', 'profile')).toMatchObject({ start_date: '2020-02-15' });
      const conflicts = await db.getAllAsync<{ mine: string }>('SELECT mine FROM sync_conflicts');
      expect(JSON.parse(conflicts[0].mine)).toMatchObject({ start_date: '2020-02-14' });
    } finally {
      b.close();
    }
  });
});
