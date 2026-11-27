import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { writeRows } from '@/db/write';
import { myMemberId } from '@/lib/member';

import { capsuleLock, contributions, parseTally } from '../lib/capsule-state';
import { addToCapsule, markOpened, readCapsule, readCapsuleSet, removeFromCapsule, sealCapsule, sealOpenWhen } from './capsules';

let db: TestDatabase;
const PARTNER = 'partner-1';

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

describe('time capsules', () => {
  test('sealing writes the capsule, its items and my count; adding again with the same form id adds nothing twice', async () => {
    const me = myMemberId();
    await sealCapsule({ id: 'c1', title: 'Our 5th', unlockAt: '2031-02-14T00:00:00.000Z', cover: null, items: [{ kind: 'letter', body: 'Dear us' }] }, me);
    let { capsule } = await readCapsule(db, 'c1');
    expect(parseTally(capsule!.condition)).toEqual({ [me]: 1 });

    await addToCapsule(capsule!, 'form-2', [{ kind: 'letter', body: 'P.S.' }, { kind: 'photo', media: 'documents://capsules/a.jpg' }], me, db);
    ({ capsule } = await readCapsule(db, 'c1'));
    await addToCapsule(capsule!, 'form-2', [{ kind: 'letter', body: 'P.S.' }, { kind: 'photo', media: 'documents://capsules/a.jpg' }], me, db);
    const detail = await readCapsule(db, 'c1');
    expect(detail.items).toHaveLength(3);
    expect(parseTally(detail.capsule!.condition)).toEqual({ [me]: 3 });
  });

  test('my count never touches the partner’s, and removing one of mine lowers mine', async () => {
    const me = myMemberId();
    await sealCapsule({ id: 'c1', title: 'Our 5th', unlockAt: '2031-02-14T00:00:00.000Z', cover: null, items: [{ kind: 'letter', body: 'a' }, { kind: 'letter', body: 'b' }] }, me);
    // The partner's phone wrote their count (their items never reach this phone while it's locked).
    const { capsule } = await readCapsule(db, 'c1');
    await writeRows([{ table: 'capsules', row: { id: 'c1', condition: JSON.stringify({ items: { ...parseTally(capsule!.condition), [PARTNER]: 4 } }) } }], { db, memberId: PARTNER });

    const before = await readCapsule(db, 'c1');
    await removeFromCapsule(before.capsule!, before.items[0], me, db);
    const after = await readCapsule(db, 'c1');
    expect(parseTally(after.capsule!.condition)).toEqual({ [me]: 1, [PARTNER]: 4 });
    expect(contributions(after.capsule!, after.items, me)).toEqual({ mine: 1, partner: 4, partnerPending: 4 });
  });

  test('opening is one row per person and turns the capsule to opened for me only', async () => {
    const me = myMemberId();
    await sealCapsule({ id: 'c1', title: 'Past', unlockAt: '2026-01-01T00:00:00.000Z', cover: null, items: [{ kind: 'letter', body: 'a' }] }, me);
    await markOpened('c1', me);
    await markOpened('c1', me);
    const { capsule, opens } = await readCapsule(db, 'c1');
    expect(opens).toHaveLength(1);
    expect(capsuleLock(capsule!, opens, me, new Date())).toBe('opened');
    expect(capsuleLock(capsule!, opens, PARTNER, new Date())).toBe('ready');
  });
});

test('Open-When letters are listed apart from capsules, with their items', async () => {
  await sealOpenWhen({ id: 'w1', condition: 'miss_me', title: 'Open when you miss me', forMember: PARTNER, items: [{ kind: 'letter', body: 'I’m here' }] });
  await sealCapsule({ id: 'c1', title: 'Our 5th', unlockAt: '2031-02-14T00:00:00.000Z', cover: null, items: [{ kind: 'letter', body: 'x' }] }, myMemberId());
  const letters = await readCapsuleSet(db, 'open_when');
  expect(letters.capsules.map((c) => c.id)).toEqual(['w1']);
  expect(letters.items.map((i) => i.id)).toEqual(['w1:0']);
  expect(letters.capsules[0]).toMatchObject({ unlock_at: null, for_member: PARTNER, condition: 'miss_me' });
});
