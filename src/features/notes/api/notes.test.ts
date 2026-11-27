import { afterEach, beforeEach, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { writeRow } from '@/db/write';
import { myMemberId } from '@/lib/member';

import { noteRowFrom } from '../lib/compose';
import { DEFAULT_ENVELOPE, parseEnvelope } from '../lib/envelope-style';
import { partitionNotes } from '../lib/inbox';
import { markRead, readInbox, readNote, SenderCannotReact, sendPulse, setReaction } from './notes';

let db: TestDatabase;
const PARTNER = 'partner-1';

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

test('a received note is unread until I read it; reading twice keeps one row', async () => {
  const me = myMemberId();
  await writeRow('notes', { id: 'n1', kind: 'note', body: 'Hi', to_member: me }, { db, memberId: PARTNER });
  let rows = await readInbox(db, me);
  expect(partitionNotes(rows.notes, rows.readIds, me, new Date()).unreadCount).toBe(1);

  await markRead('n1', me);
  await markRead('n1', me);
  rows = await readInbox(db, me);
  expect(partitionNotes(rows.notes, rows.readIds, me, new Date()).unreadCount).toBe(0);
  expect((await readNote(db, 'n1')).reads).toHaveLength(1);
});

test('a reaction can be changed and taken back', async () => {
  const me = myMemberId();
  await writeRow('notes', { id: 'n1', kind: 'note', body: 'Hi', to_member: me }, { db, memberId: PARTNER });
  await setReaction('n1', me, '❤️');
  await setReaction('n1', me, '🥹');
  expect((await readNote(db, 'n1')).reactions.map((r) => r.emoji)).toEqual(['🥹']);
  await setReaction('n1', me, null);
  expect((await readNote(db, 'n1')).reactions).toEqual([]);
});

test('only the receiver can react: the sender of a note cannot, and nothing is saved', async () => {
  const me = myMemberId();
  await writeRow('notes', { id: 'mine', kind: 'note', body: 'Hi', to_member: PARTNER }, { db, memberId: me });
  await expect(setReaction('mine', me, '❤️')).rejects.toBeInstanceOf(SenderCannotReact);
  expect((await readNote(db, 'mine')).reactions).toEqual([]);
  // A note that does not exist cannot be reacted to either.
  await expect(setReaction('nope', me, '❤️')).rejects.toBeInstanceOf(SenderCannotReact);
  // Taking a reaction back is always allowed.
  await expect(setReaction('mine', me, null)).resolves.toBeUndefined();
});

test('the letters box carries each note’s reactions, once each, and drops one taken back', async () => {
  const me = myMemberId();
  await writeRow('notes', { id: 'n1', kind: 'note', body: 'Hi', to_member: me }, { db, memberId: PARTNER });
  await setReaction('n1', me, '❤️');
  expect((await readInbox(db, me)).reactions.get('n1')).toEqual(['❤️']);
  await setReaction('n1', me, null);
  expect((await readInbox(db, me)).reactions.get('n1')).toBeUndefined();
});

test('a pulse is a note row with no words, kept out of the letters', async () => {
  const me = myMemberId();
  await sendPulse(PARTNER);
  const rows = await readInbox(db, me);
  expect(rows.notes).toHaveLength(1);
  expect(rows.notes[0]).toMatchObject({ kind: 'pulse', body: null, to_member: PARTNER, updated_by: me });
  expect(partitionNotes(rows.notes, rows.readIds, me, new Date()).sent).toEqual([]);
});

test('a note round-trips through the local database with and without an envelope style', async () => {
  const me = myMemberId();
  const styled = noteRowFrom({ kind: 'note', body: 'Hi', photo: null, voice: null, scheduled: false, deliverAt: '', envelope: { seal: 'ruby', monogram: 'AL', paper: 'kraft' } }, { id: 'styled', media: null, toMember: me, envelopeAllowed: true });
  const plain = noteRowFrom({ kind: 'note', body: 'Hi', photo: null, voice: null, scheduled: false, deliverAt: '' }, { id: 'plain', media: null, toMember: me });
  await writeRow('notes', styled, { db, memberId: PARTNER });
  await writeRow('notes', plain, { db, memberId: PARTNER });
  const rows = (await readInbox(db, me)).notes;
  expect(parseEnvelope(rows.find((n) => n.id === 'styled')?.envelope)).toEqual({ seal: 'ruby', monogram: 'AL', paper: 'kraft' });
  expect(rows.find((n) => n.id === 'plain')?.envelope).toBeNull();
  expect(parseEnvelope(rows.find((n) => n.id === 'plain')?.envelope)).toEqual(DEFAULT_ENVELOPE);
});
