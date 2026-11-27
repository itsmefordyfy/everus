import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { writeRow } from '@/db/write';

import { encodeReply } from '../lib/history';
import { consentStatus } from '../lib/request-builders';
import {
  addMessage,
  checkinRows,
  clearHistory,
  consentRows,
  dateIdeaPlanId,
  existingPlans,
  journalEntries,
  listChats,
  listMessages,
  memoriesForSearch,
  saveDateIdea,
  setCheckinConsent,
  startChat,
  yearMoments,
} from './companion-repo';

let db: TestDatabase;

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});
afterEach(() => db.close());

const outbox = () => db.getAllAsync<{ tbl: string; id: string }>('SELECT tbl, id FROM sync_outbox ORDER BY tbl, id');

describe('history on this phone', () => {
  test('a conversation keeps its messages in order and rises to the top when one is added', async () => {
    await startChat('c1', 'chat', 'First', { db, now: '2026-11-22T10:00:00.000Z' });
    await startChat('c2', 'gifts', 'Second', { db, now: '2026-11-22T10:01:00.000Z' });
    await addMessage('c1', 'user', 'Hi Evy', { db, now: '2026-11-22T10:02:00.000Z' });
    await addMessage('c1', 'assistant', encodeReply('chat', { reply: 'Hello' }), { db, now: '2026-11-22T10:02:01.000Z' });
    expect((await listChats(db)).map((chat) => chat.id)).toEqual(['c1', 'c2']);
    expect((await listMessages('c1', db)).map((message) => message.role)).toEqual(['user', 'assistant']);
    // Never synced.
    expect(await outbox()).toEqual([]);
  });

  test('Clear history removes every conversation and message', async () => {
    await startChat('c1', 'chat', 'First', { db });
    await addMessage('c1', 'user', 'Private words', { db });
    await clearHistory(db);
    expect(await listChats(db)).toEqual([]);
    expect(await db.getAllAsync('SELECT * FROM ai_messages')).toEqual([]);
  });
});

describe('consent', () => {
  test('one synced row per person, changeable, read with the partner’s once it arrives', async () => {
    await setCheckinConsent('yes', { db, memberId: 'me' });
    await setCheckinConsent('no', { db, memberId: 'me' });
    await setCheckinConsent('yes', { db, memberId: 'me' });
    expect(await db.getAllAsync('SELECT id, gate, kind, value FROM answers')).toEqual([{ id: 'ai-consent:me', gate: 'ai-consent', kind: 'checkin', value: 'yes' }]);
    expect(await outbox()).toEqual([{ tbl: 'answers', id: 'ai-consent:me' }]);
    expect(consentStatus(await consentRows(db), 'me')).toEqual({ me: 'yes', partner: null, both: false });
    await writeRow('answers', { id: 'ai-consent:them', gate: 'ai-consent', kind: 'checkin', prompt_id: 'ai-consent', member_id: 'them', value: 'yes' }, { db, memberId: 'them' });
    expect(consentStatus(await consentRows(db), 'me').both).toBe(true);
    // The consent rows are not this week's check-in.
    expect(await checkinRows('2026-W47', db)).toEqual([]);
  });
});

describe('what requests are built from', () => {
  test('memories skip deleted ones; a year’s moments are that year only', async () => {
    await writeRow('memories', { id: 'a', title: 'Beach', happened_on: '2025-04-02' }, { db });
    await writeRow('memories', { id: 'b', title: 'City', happened_on: '2024-01-01' }, { db });
    await writeRow('memories', { id: 'gone', title: 'Gone', happened_on: '2025-05-05', deleted_at: '2026-01-01T00:00:00Z' }, { db });
    await db.runAsync("UPDATE memories SET deleted_at = '2026-01-01' WHERE id = 'gone'");
    await writeRow('milestones', { id: 'ms', title: 'Moved in', date: '2025-09-01', kind: 'moved_in' }, { db });
    expect((await memoriesForSearch(db)).map((row) => row.id)).toEqual(['a', 'b']);
    const year = await yearMoments(2025, db);
    expect(year.memories.map((row) => row.id)).toEqual(['a']);
    expect(year.milestones).toEqual([{ title: 'Moved in', date: '2025-09-01' }]);
  });

  test('journal entries are read only to pick one; empty ones are left out', async () => {
    await writeRow('journal_entries', { id: 'j1', kind: 'entry', title: 'Tuesday', body: 'Felt close today' }, { db });
    await writeRow('journal_entries', { id: 'j2', kind: 'entry', title: 'Blank', body: '  ' }, { db });
    expect((await journalEntries(db)).map((entry) => entry.id)).toEqual(['j1']);
  });
});

describe('saving a date idea', () => {
  test('one plan per idea, however often it is tapped', async () => {
    const idea = { title: 'Sunset picnic', summary: 'Slow and sweet.', itinerary: ['Pack', 'Watch the sun go down'], cost: '₱800' };
    const id = dateIdeaPlanId('msg1', 0);
    await saveDateIdea(id, idea, 'Quezon City', { db });
    await saveDateIdea(id, idea, 'Quezon City', { db });
    const plans = await db.getAllAsync<{ id: string; kind: string; status: string; notes: string; place_name: string }>('SELECT id, kind, status, notes, place_name FROM plans');
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({ id: 'evy-msg1-0', kind: 'date_idea', status: 'idea', place_name: 'Quezon City' });
    expect(plans[0].notes).toContain('1. Pack');
    expect(await existingPlans([id, 'evy-msg1-1'], db)).toEqual(new Set([id]));
  });
});
