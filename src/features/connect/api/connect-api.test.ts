import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { liveRow } from '@/db/read';
import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { applyRemoteRow } from '@/db/write';

import { dailyGate } from '../lib/gates';
import { revealView } from '../lib/reveal';
import { answersOfKind, gateAnswers, gateReactions, markChallengeDay, saveAnswer, saveLoveLanguage, startChallenge, challengeRuns, stopChallenge, toggleReaction } from './connect-api';

let db: TestDatabase;
const ME = 'me-id';
const LEO = 'leo-id';
const as = (memberId: string) => ({ db, memberId });

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});
afterEach(() => db.close());

describe('answers', () => {
  test('one row per person per gate: saving twice updates it', async () => {
    const gate = dailyGate('2026-11-22');
    await saveAnswer({ gate, kind: 'daily', promptId: 'mem-01', value: 'First' }, as(ME));
    await saveAnswer({ gate, kind: 'daily', promptId: 'mem-01', value: 'Second' }, as(ME));
    const rows = await gateAnswers(gate, db);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: `${gate}:${ME}`, value: 'Second', member_id: ME });
    expect(await db.getAllAsync('SELECT tbl, id FROM sync_outbox')).toEqual([{ tbl: 'answers', id: `${gate}:${ME}` }]);
  });

  test('a partner row pulled from the server reveals the gate', async () => {
    const gate = dailyGate('2026-11-22');
    await saveAnswer({ gate, kind: 'daily', promptId: 'mem-01', value: 'Mine' }, as(ME));
    expect(revealView(await gateAnswers(gate, db), ME, gate).state).toBe('waiting');
    await applyRemoteRow('answers', { id: `${gate}:${LEO}`, gate, kind: 'daily', prompt_id: 'mem-01', member_id: LEO, value: 'Leo’s', created_at: '2026-11-22T09:00:00Z', updated_at: '2026-11-22T09:00:00Z', updated_by: LEO, deleted_at: null }, { db });
    expect(revealView(await gateAnswers(gate, db), ME, gate)).toMatchObject({ state: 'revealed', partner: { value: 'Leo’s' } });
  });
});

describe('reactions', () => {
  test('set, change, and the same emoji again removes it', async () => {
    const gate = dailyGate('2026-11-22');
    await toggleReaction(gate, '🥹', as(ME));
    await toggleReaction(gate, '😂', as(ME));
    expect((await gateReactions(gate, db)).map((row) => row.emoji)).toEqual(['😂']);
    await toggleReaction(gate, '😂', as(ME));
    expect(await gateReactions(gate, db)).toEqual([]);
    await toggleReaction(gate, '🤍', as(ME));
    expect((await gateReactions(gate, db)).map((row) => [row.id, row.emoji])).toEqual([[`${gate}:${ME}`, '🤍']]);
  });
});

describe('challenges', () => {
  test('one active run per challenge; stopping frees it', async () => {
    const first = await startChallenge('appreciation-7', '2026-11-20', as(ME));
    expect(await startChallenge('appreciation-7', '2026-11-21', as(ME))).toBe(first);
    await stopChallenge(first, as(ME));
    const second = await startChallenge('appreciation-7', '2026-11-22', as(ME));
    expect(second).not.toBe(first);
    expect((await challengeRuns(db)).map((run) => run.status).sort()).toEqual(['active', 'stopped']);
  });

  test('the last day done by both closes the run', async () => {
    const runId = await startChallenge('appreciation-7', '2026-11-20', as(ME));
    for (let day = 1; day <= 7; day += 1) {
      await markChallengeDay({ runId, day, done: true, today: '2026-11-26', withPartner: true }, as(LEO));
    }
    for (let day = 1; day <= 6; day += 1) {
      expect((await markChallengeDay({ runId, day, done: true, note: day === 1 ? '  Lovely  ' : '', today: '2026-11-26', withPartner: true }, as(ME))).completed).toBe(false);
    }
    expect(await liveRow('challenge_days', `${runId}:1:${ME}`, db)).toMatchObject({ note: 'Lovely' });
    expect((await markChallengeDay({ runId, day: 7, done: true, today: '2026-11-26', withPartner: true }, as(ME))).completed).toBe(true);
    expect((await liveRow('challenge_runs', runId, db))?.status).toBe('done');
  });

  test('un-marking a day clears done_at on the same row', async () => {
    const runId = await startChallenge('dates-14', '2026-11-20', as(ME));
    await markChallengeDay({ runId, day: 1, done: true, today: '2026-11-20', withPartner: false }, as(ME));
    await markChallengeDay({ runId, day: 1, done: false, today: '2026-11-20', withPartner: false }, as(ME));
    expect(await liveRow('challenge_days', `${runId}:1:${ME}`, db)).toMatchObject({ done_at: null });
  });
});

describe('love language', () => {
  test('saves to my people row, creating it when missing', async () => {
    await saveLoveLanguage('time', as(ME));
    expect(await liveRow('people', ME, db)).toMatchObject({ love_language: 'time' });
    await saveLoveLanguage('words', as(ME));
    expect(await liveRow('people', ME, db)).toMatchObject({ love_language: 'words' });
  });
});

describe('check-in history', () => {
  test('skips Ask Evy’s consent rows (kind checkin, gate ai-consent)', async () => {
    await saveAnswer({ gate: 'checkin:2026-W47', kind: 'checkin', promptId: 'checkin', value: '{"mood":4}' }, as(ME));
    // How the companion stores "Let AI read our check-ins" (features/companion: CONSENT_GATE).
    await saveAnswer({ gate: 'ai-consent', kind: 'checkin', promptId: 'ai-consent', value: 'yes' }, as(ME));
    const rows = await answersOfKind('checkin', db);
    expect(rows.map((row) => row.gate)).toEqual(['checkin:2026-W47']);
  });

  test('every kind lists only its own gates', async () => {
    await saveAnswer({ gate: dailyGate('2026-11-22'), kind: 'daily', promptId: 'q', value: 'A' }, as(ME));
    await saveAnswer({ gate: 'tot:pair-1', kind: 'this_or_that', promptId: 'pair-1', value: 'a' }, as(ME));
    expect((await answersOfKind('daily', db)).map((row) => row.gate)).toEqual(['daily:2026-11-22']);
    expect((await answersOfKind('this_or_that', db)).map((row) => row.gate)).toEqual(['tot:pair-1']);
  });
});
