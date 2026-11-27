import { describe, expect, test } from '@jest/globals';

import type { MilestoneRow, PersonRow, PlanRow } from '@/db/schema';
import { isTemplate } from '@/features/notes/content/templates';
import { createResultLedger } from '@/lib/result-ledger';

import { handleWatchCommand, type CommandContext } from './commands';
import { parseWatchCommand } from './lib/parse-command';
import { QUICK_NOTES, quickNoteById } from './lib/quick-notes';
import { toWatchSnapshot, type SnapshotInput } from './lib/snapshot';
import type { WatchResult } from './types';

const base = { created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z', updated_by: null, deleted_at: null };
const NOW = new Date(2026, 10, 23, 12, 0, 0);

const person = (id: string, name: string, birthday: string | null = null): PersonRow => ({ ...base, id, display_name: name, nickname: null, birthday, photo: null, photo_remote_path: null, love_language: null, city: null, time_zone: null });
const milestone = (id: string, title: string, date: string): MilestoneRow => ({
  ...base,
  id,
  title,
  date,
  kind: 'custom',
  repeats_yearly: 0,
  remind_days_before: null,
  icon: null,
  note: null,
  memory_id: null,
  shared: 1,
  created_by: null,
  photo: null,
  photo_remote_path: null, lat: null, lng: null,
});
const plan = (id: string, title: string, plannedFor: string): PlanRow => ({
  ...base,
  id,
  kind: 'date_idea',
  title,
  notes: null,
  budget_cents: null,
  currency: null,
  status: 'planned',
  planned_for: plannedFor,
  place_name: 'Blue Door',
  link: null,
  memory_id: null,
  created_by: null,
  shared: 1,
});

const input = (extra: Partial<SnapshotInput> = {}): SnapshotInput => ({
  now: NOW,
  linked: true,
  me: 'me',
  partnerId: 'leo',
  people: [person('me', 'Mia'), person('leo', 'Leo')],
  startDate: '2023-12-14',
  milestones: [],
  plans: [],
  answers: [],
  partnerAnsweredToday: false,
  lastPulseAt: null,
  plus: false,
  visits: { apart: true, free: null, freeNote: null, plans: [] },
  ...extra,
});

describe('parseWatchCommand', () => {
  test('accepts the three commands', () => {
    expect(parseWatchCommand('{"id":"a","type":"snapshot.request"}')).toEqual({ id: 'a', type: 'snapshot.request' });
    expect(parseWatchCommand('{"id":"a","type":"pulse.send"}')).toEqual({ id: 'a', type: 'pulse.send' });
    expect(parseWatchCommand('{"id":"a","type":"note.send","noteId":"love"}')).toEqual({ id: 'a', type: 'note.send', noteId: 'love' });
  });
  test.each(['nope', '[]', '{"type":"pulse.send"}', '{"id":"","type":"pulse.send"}', '{"id":"a","type":"note.send"}', '{"id":"a","type":"trip.start"}'])('rejects %s', (json) => {
    expect(parseWatchCommand(json)).toBeNull();
  });
});

describe('quick notes', () => {
  test('ids are unique, the app’s own templates stay one source, nothing is empty', () => {
    expect(new Set(QUICK_NOTES.map((note) => note.id)).size).toBe(QUICK_NOTES.length);
    for (const note of QUICK_NOTES) {
      expect(note.text.trim()).not.toBe('');
      if (note.kind !== 'note') expect(isTemplate(note.text)).toBe(true);
    }
    expect(quickNoteById('nope')).toBeUndefined();
  });
});

describe('toWatchSnapshot', () => {
  test('names, start date, the anniversary as next, no plan', () => {
    const snapshot = toWatchSnapshot(input());
    expect(snapshot).toMatchObject({ v: 1, names: 'Mia & Leo', partnerName: 'Leo', linked: true, startDate: '2023-12-14', plan: null, pulseReadyAt: null });
    expect(snapshot.next).toEqual({ title: '3rd anniversary', date: '2026-12-14', kind: 'anniversary' });
    expect(snapshot.quickNotes).toHaveLength(QUICK_NOTES.length);
  });
  test('a nearer milestone or birthday beats the anniversary, and a tie keeps the anniversary', () => {
    expect(toWatchSnapshot(input({ milestones: [milestone('trip', 'Trip to Cebu', '2026-12-01')] })).next).toEqual({ title: 'Trip to Cebu', date: '2026-12-01', kind: 'milestone' });
    expect(toWatchSnapshot(input({ people: [person('me', 'Mia'), person('leo', 'Leo', '1995-11-30')] })).next).toMatchObject({ kind: 'birthday', date: '2026-11-30' });
    expect(toWatchSnapshot(input({ milestones: [milestone('same', 'Same day', '2026-12-14')] })).next?.kind).toBe('anniversary');
  });
  test('no start date: no anniversary', () => {
    expect(toWatchSnapshot(input({ startDate: null })).next).toBeNull();
  });
  test('the next planned date', () => {
    const at = new Date(2026, 10, 28, 19, 30).toISOString();
    expect(toWatchSnapshot(input({ plans: [plan('p', 'Dinner', at)] })).plan).toEqual({ id: 'p', title: 'Dinner', at, place: 'Blue Door' });
  });
  test('who answered today’s question, including the server’s signal before the answer arrives', () => {
    expect(toWatchSnapshot(input({ answers: [{ member_id: 'me' }] })).question).toEqual({ mine: true, partner: false });
    expect(toWatchSnapshot(input({ answers: [{ member_id: 'leo' }] })).question).toEqual({ mine: false, partner: true });
    expect(toWatchSnapshot(input({ partnerAnsweredToday: true })).question).toEqual({ mine: false, partner: true });
  });
  test('the ten-minute pulse rule becomes a time the Watch can count down to', () => {
    const justNow = new Date(NOW.getTime() - 4 * 60_000).toISOString();
    expect(toWatchSnapshot(input({ lastPulseAt: justNow })).pulseReadyAt).toBe(NOW.getTime() + 6 * 60_000);
    expect(toWatchSnapshot(input({ lastPulseAt: new Date(NOW.getTime() - 11 * 60_000).toISOString() })).pulseReadyAt).toBeNull();
  });
  describe('the next visit (Long distance, Plus)', () => {
    const planRow = (id: string, startsOn: string, endsOn: string | null = null, from: string | null = 'Manila', to: string | null = 'Naga') => ({
      id,
      starts_on: startsOn,
      ends_on: endsOn,
      booked: 1 as const,
      from_place: from,
      to_place: to,
    });
    test('a Free couple gets no visit, whatever is saved', () => {
      expect(toWatchSnapshot(input({ plus: false, visits: { apart: true, free: '2026-12-20', freeNote: 'Christmas', plans: [planRow('v1', '2026-12-05')] } })).visit).toBeNull();
    });
    test('Plus gets the earliest visit with its route, or the date set on Long distance with its note', () => {
      expect(toWatchSnapshot(input({ plus: true, visits: { apart: true, free: null, freeNote: null, plans: [planRow('v2', '2027-01-10'), planRow('v1', '2026-12-05')] } })).visit).toEqual({ date: '2026-12-05', title: 'Manila to Naga' });
      expect(toWatchSnapshot(input({ plus: true, visits: { apart: true, free: '2026-12-20', freeNote: ' Christmas at home ', plans: [planRow('v1', '2026-12-05')] } })).visit).toEqual({ date: '2026-12-20', title: 'Christmas at home' });
    });
    test('nothing while the couple is not apart, with no visit ahead, or when the only date has passed', () => {
      expect(toWatchSnapshot(input({ plus: true, visits: { apart: false, free: '2026-12-20', freeNote: null, plans: [] } })).visit).toBeNull();
      expect(toWatchSnapshot(input({ plus: true })).visit).toBeNull();
      expect(toWatchSnapshot(input({ plus: true, visits: { apart: true, free: '2026-11-01', freeNote: null, plans: [] } })).visit).toBeNull();
    });
    test('a visit under way is today, and the title is null when no place was given', () => {
      expect(toWatchSnapshot(input({ plus: true, visits: { apart: true, free: null, freeNote: null, plans: [planRow('v1', '2026-11-20', '2026-11-25', null, null)] } })).visit).toEqual({ date: '2026-11-23', title: null });
    });
  });
  test('the Watch is told whether sending is open: Plus opens it, Free does not, and canSend overrides while the plan is unknown', () => {
    expect(toWatchSnapshot(input({ plus: true })).plus).toBe(true);
    expect(toWatchSnapshot(input({ plus: false })).plus).toBe(false);
    expect(toWatchSnapshot(input({ plus: false, canSend: true })).plus).toBe(true);
    // The next visit stays Plus-only whatever canSend says.
    expect(toWatchSnapshot(input({ plus: false, canSend: true, visits: { apart: true, free: '2026-12-20', freeNote: null, plans: [] } })).visit).toBeNull();
  });
  test('alone: not linked', () => {
    expect(toWatchSnapshot(input({ linked: false, partnerId: null, people: [person('me', 'Mia')] }))).toMatchObject({ linked: false, names: 'Mia', partnerName: null });
  });
});

function setup(overrides: { linked?: boolean; lastPulseAt?: string | null; failSend?: boolean; plus?: boolean } = {}) {
  const store: { value: string | null } = { value: null };
  const calls: string[] = [];
  const written: Record<string, unknown>[] = [];
  let pulse = overrides.lastPulseAt ?? null;
  let id = 0;
  const ctx: CommandContext = {
    now: () => NOW.getTime(),
    linked: () => overrides.linked ?? true,
    partnerId: () => 'leo',
    lastPulseAt: () => pulse,
    recordPulse: (stamp) => {
      pulse = stamp;
    },
    ledger: createResultLedger<WatchResult>({ read: () => store.value, write: (value) => (store.value = value) }),
    newId: () => `note-${++id}`,
    sendPulse: async (to) => {
      if (overrides.failSend) throw new Error('db');
      calls.push(`pulse:${to}`);
    },
    sendNote: async (row) => {
      if (overrides.failSend) throw new Error('db');
      written.push(row);
    },
    notifyPartner: (event, url) => calls.push(`notify:${event}:${url}`),
    pushSnapshot: () => calls.push('snapshot'),
    plus: () => overrides.plus ?? true,
  };
  return { ctx, calls, written };
}

describe('handleWatchCommand', () => {
  test('a pulse is written for the partner, pushed to them and recorded', async () => {
    const { ctx, calls } = setup();
    expect(await handleWatchCommand(ctx, { id: 'a', type: 'pulse.send' })).toEqual({ ok: true });
    expect(calls).toEqual(['pulse:leo', 'notify:pulse:/notes', 'snapshot']);
    // The shared ten-minute rule now applies to the next tap, from the app's own button or the Watch.
    expect(await handleWatchCommand(ctx, { id: 'b', type: 'pulse.send' })).toEqual({ ok: false, reason: 'wait', data: { waitSeconds: 600 } });
  });
  test('a retry with the same id gets the first answer and sends nothing twice', async () => {
    const { ctx, calls } = setup();
    await handleWatchCommand(ctx, { id: 'a', type: 'pulse.send' });
    expect(await handleWatchCommand(ctx, { id: 'a', type: 'pulse.send' })).toEqual({ ok: true });
    expect(calls.filter((call) => call.startsWith('pulse:'))).toHaveLength(1);
  });
  test('a quick note is sent as a note row to the partner, and an unknown id sends nothing', async () => {
    const { ctx, written, calls } = setup();
    expect(await handleWatchCommand(ctx, { id: 'n1', type: 'note.send', noteId: 'morning' })).toEqual({ ok: true });
    expect(written).toEqual([{ id: 'note-1', kind: 'good_morning', body: quickNoteById('morning')?.text, media: null, deliver_at: null, to_member: 'leo' }]);
    expect(calls).toContain('notify:note:/notes/note-1');
    expect(await handleWatchCommand(ctx, { id: 'n2', type: 'note.send', noteId: 'made-up' })).toEqual({ ok: false, reason: 'unknown_note' });
    expect(written).toHaveLength(1);
  });
  test('without Pro nothing is sent from the Watch: a heart and a note are refused, a snapshot still goes', async () => {
    const { ctx, written, calls } = setup({ plus: false });
    expect(await handleWatchCommand(ctx, { id: 'a', type: 'pulse.send' })).toEqual({ ok: false, reason: 'pro_required' });
    expect(await handleWatchCommand(ctx, { id: 'b', type: 'note.send', noteId: 'love' })).toEqual({ ok: false, reason: 'pro_required' });
    expect(written).toEqual([]);
    expect(calls).toEqual([]);
    expect(await handleWatchCommand(ctx, { id: 's', type: 'snapshot.request' })).toEqual({ ok: true });
    expect(calls).toEqual(['snapshot']);
  });
  test('alone, nothing is sent', async () => {
    const { ctx, written, calls } = setup({ linked: false });
    expect(await handleWatchCommand(ctx, { id: 'a', type: 'pulse.send' })).toEqual({ ok: false, reason: 'not_linked' });
    expect(await handleWatchCommand(ctx, { id: 'b', type: 'note.send', noteId: 'love' })).toEqual({ ok: false, reason: 'not_linked' });
    expect(written).toEqual([]);
    expect(calls).toEqual([]);
  });
  test('a failed write answers failed and can be retried under the same id', async () => {
    const { ctx } = setup({ failSend: true });
    expect(await handleWatchCommand(ctx, { id: 'a', type: 'pulse.send' })).toEqual({ ok: false, reason: 'failed' });
    expect(ctx.ledger.find('a')).toBeUndefined();
  });
  test('a snapshot request pushes and is not remembered', async () => {
    const { ctx, calls } = setup();
    expect(await handleWatchCommand(ctx, { id: 's', type: 'snapshot.request' })).toEqual({ ok: true });
    expect(calls).toEqual(['snapshot']);
    expect(ctx.ledger.find('s')).toBeUndefined();
  });
});
