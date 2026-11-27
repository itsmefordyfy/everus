import { describe, expect, test } from '@jest/globals';

import type { AnswerRow, PlanRow } from '@/db/schema';

import { dailyGate, isFirstRun, partnerNudge, pickFeaturedMemory, questionStatus, upcomingPlans, type HomeMemory } from './summary';

const at = (day: string, hours = 12) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hours, 0, 0);
};

const base = { updated_at: '2026-01-01T00:00:00.000Z', deleted_at: null };

const memory = (id: string, happened_on: string, extra: Partial<HomeMemory> = {}): HomeMemory => ({
  id,
  title: id,
  caption: null,
  happened_on,
  place_name: null,
  is_favorite: 0,
  created_at: `${happened_on}T10:00:00.000Z`,
  updated_by: 'me',
  cover: null,
  ...extra,
});

const cover = (memoryId: string) => ({ memoryId, mediaId: `${memoryId}-p`, uri: 'documents://memories/a.jpg', thumbUri: null });

const plan = (id: string, extra: Partial<PlanRow> = {}): PlanRow => ({
  ...base,
  id,
  created_by: null,
  shared: 1,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_by: 'me',
  kind: 'date_idea',
  title: id,
  notes: null,
  budget_cents: null,
  currency: null,
  status: 'planned',
  planned_for: null,
  place_name: null,
  link: null,
  memory_id: null,
  ...extra,
});

const answer = (gate: string, member: string): AnswerRow => ({
  ...base,
  id: `${gate}:${member}`,
  created_at: '2026-11-22T08:00:00.000Z',
  updated_by: member,
  gate,
  kind: 'daily',
  prompt_id: 'q1',
  member_id: member,
  value: 'Yes',
});

describe('pickFeaturedMemory', () => {
  test('the most recent favorite wins, with or without a photo', () => {
    const picked = pickFeaturedMemory([
      memory('old-fav', '2024-01-01', { is_favorite: 1, cover: cover('old-fav') }),
      memory('new-fav', '2025-06-01', { is_favorite: 1 }),
      memory('newest', '2026-11-01', { cover: cover('newest') }),
    ]);
    expect(picked?.id).toBe('new-fav');
  });

  test('without favorites, the most recent memory that has a photo', () => {
    const picked = pickFeaturedMemory([memory('text-only', '2026-11-20'), memory('photo', '2026-10-01', { cover: cover('photo') }), memory('older-photo', '2026-01-01', { cover: cover('older-photo') })]);
    expect(picked?.id).toBe('photo');
  });

  test('nothing to feature: no favorites and no photos', () => {
    expect(pickFeaturedMemory([memory('text-only', '2026-11-20')])).toBeNull();
    expect(pickFeaturedMemory([])).toBeNull();
  });

  test('the same day: the one added later wins', () => {
    const picked = pickFeaturedMemory([
      memory('first', '2026-11-01', { is_favorite: 1, created_at: '2026-11-01T08:00:00.000Z' }),
      memory('second', '2026-11-01', { is_favorite: 1, created_at: '2026-11-01T09:00:00.000Z' }),
    ]);
    expect(picked?.id).toBe('second');
  });
});

describe('upcomingPlans', () => {
  const now = at('2026-11-22', 15);
  const plans = [
    plan('later', { planned_for: new Date(2026, 11, 24, 19).toISOString() }),
    plan('tonight', { planned_for: new Date(2026, 10, 22, 20).toISOString() }),
    plan('this-morning', { planned_for: new Date(2026, 10, 22, 9).toISOString() }),
    plan('yesterday', { planned_for: new Date(2026, 10, 21, 20).toISOString() }),
    plan('idea', { status: 'idea', planned_for: new Date(2026, 10, 25, 20).toISOString() }),
    plan('done', { status: 'done', planned_for: new Date(2026, 10, 25, 20).toISOString() }),
    plan('undated'),
    plan('goal', { kind: 'goal', planned_for: new Date(2026, 10, 23, 12).toISOString() }),
    plan('next-week', { planned_for: new Date(2026, 10, 29, 12).toISOString() }),
  ];

  test('planned dates from today on, soonest first, three at most', () => {
    expect(upcomingPlans(plans, now).map((p) => p.id)).toEqual(['this-morning', 'tonight', 'next-week']);
  });

  test('a limit of five shows more', () => {
    expect(upcomingPlans(plans, now, 5).map((p) => p.id)).toEqual(['this-morning', 'tonight', 'next-week', 'later']);
  });

  test('an unreadable time is skipped', () => {
    expect(upcomingPlans([plan('bad', { planned_for: 'soon' })], now)).toEqual([]);
  });
});

describe('dailyGate', () => {
  test('is the local day of the answering phone', () => {
    expect(dailyGate(at('2026-11-22', 23))).toBe('daily:2026-11-22');
  });
});

describe('questionStatus', () => {
  const gate = 'daily:2026-11-22';
  test('reads mine and my partner’s answer for the gate', () => {
    expect(questionStatus([], 'me')).toEqual({ mine: false, partner: false });
    expect(questionStatus([answer(gate, 'me')], 'me')).toEqual({ mine: true, partner: false });
    expect(questionStatus([answer(gate, 'me'), answer(gate, 'leo')], 'me')).toEqual({ mine: true, partner: true });
    expect(questionStatus([answer(gate, 'leo')], 'me')).toEqual({ mine: false, partner: true });
  });

  test('the server’s signal says the partner answered, with their answer still hidden', () => {
    expect(questionStatus([], 'me', true)).toEqual({ mine: false, partner: true });
    // Once mine is in, the signal means nothing: their answer arrives with the next sync.
    expect(questionStatus([answer(gate, 'me')], 'me', true)).toEqual({ mine: true, partner: false });
  });
});

describe('partnerNudge', () => {
  const now = at('2026-11-22', 15);
  const input = {
    partnerId: 'leo',
    question: { mine: false, partner: false },
    memories: [] as HomeMemory[],
    plans: [] as PlanRow[],
    now,
  };

  test('no partner, no nudge', () => {
    expect(partnerNudge({ ...input, partnerId: null, question: { mine: false, partner: true } })).toBeNull();
  });

  test('the partner answered and I haven’t: my turn', () => {
    expect(partnerNudge({ ...input, question: { mine: false, partner: true } })).toEqual({ kind: 'question' });
  });

  test('a memory the partner added in the last two days', () => {
    const memories = [memory('beach', '2026-11-21', { title: 'Beach', updated_by: 'leo', created_at: new Date(2026, 10, 21, 18).toISOString() })];
    expect(partnerNudge({ ...input, memories })).toEqual({ kind: 'memory', id: 'beach', title: 'Beach' });
  });

  test('my own memory, or an old one, is no nudge', () => {
    const memories = [
      memory('mine', '2026-11-21', { updated_by: 'me', created_at: new Date(2026, 10, 21, 18).toISOString() }),
      memory('old', '2026-11-01', { updated_by: 'leo', created_at: new Date(2026, 10, 1, 18).toISOString() }),
    ];
    expect(partnerNudge({ ...input, memories })).toBeNull();
  });

  test('a new idea from the partner', () => {
    const plans = [plan('picnic', { title: 'Picnic', status: 'idea', updated_by: 'leo', created_at: new Date(2026, 10, 22, 9).toISOString() })];
    expect(partnerNudge({ ...input, plans })).toEqual({ kind: 'plan', id: 'picnic', title: 'Picnic' });
  });

  test('who created it counts, not who edited it last (created_by)', () => {
    const created = new Date(2026, 10, 21, 18).toISOString();
    // Mine, then edited by Leo: no nudge. Leo's, then edited by me: a nudge.
    const memories = [memory('mine', '2026-11-21', { created_by: 'me', updated_by: 'leo', created_at: created }), memory('his', '2026-11-20', { title: 'His', created_by: 'leo', updated_by: 'me', created_at: created })];
    expect(partnerNudge({ ...input, memories })).toEqual({ kind: 'memory', id: 'his', title: 'His' });
    const plans = [plan('p', { title: 'Mine', status: 'idea', created_by: 'me', updated_by: 'leo', created_at: created })];
    expect(partnerNudge({ ...input, plans })).toBeNull();
  });

  test('the question comes first', () => {
    const memories = [memory('beach', '2026-11-21', { updated_by: 'leo', created_at: new Date(2026, 10, 21, 18).toISOString() })];
    expect(partnerNudge({ ...input, memories, question: { mine: false, partner: true } })?.kind).toBe('question');
  });
});

describe('isFirstRun', () => {
  test('no memories and no plans', () => {
    expect(isFirstRun({ memoryCount: 0, planCount: 0 })).toBe(true);
    expect(isFirstRun({ memoryCount: 1, planCount: 0 })).toBe(false);
    expect(isFirstRun({ memoryCount: 0, planCount: 2 })).toBe(false);
  });
});
