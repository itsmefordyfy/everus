import { describe, expect, test } from '@jest/globals';

import { buildChatContext, type ChatContextSource } from './chat-context';
import { cleanChatContext } from './protocol';

const base: ChatContextSource = {
  today: '2026-11-23',
  profile: { start_date: '2018-03-20', apart: 0, next_visit: null, next_visit_note: null },
  milestones: [],
  people: [],
  plans: [],
  memories: [],
};

const memory = (title: string, happened_on: string, shared: 0 | 1 = 1, place_name: string | null = null) => ({ title, happened_on, shared, place_name });
const plan = (title: string, kind: 'date_idea' | 'travel' | 'bucket' | 'wishlist' | 'goal', status: 'idea' | 'planned' | 'done' | 'skipped', planned_for: string | null = null, shared: 0 | 1 = 1) => ({ title, kind, status, planned_for, shared });

describe('what Evy is told about the couple', () => {
  test('only the day when there is nothing else', () => {
    expect(buildChatContext({ ...base, profile: null })).toEqual({ today: '2026-11-23' });
  });

  test('the anniversary, counted from the start date', () => {
    const context = buildChatContext(base);
    expect(context.togetherSince).toBe('2018-03-20');
    expect(context.anniversary).toEqual({ inDays: 117, years: 9 });
  });

  test('privacy: nothing marked Only me is ever included', () => {
    const context = buildChatContext({
      ...base,
      memories: [memory('Boracay', '2026-05-01', 1, 'Boracay'), memory('A private one', '2026-06-01', 0)],
      plans: [plan('Picnic', 'date_idea', 'idea'), plan('Secret gift', 'date_idea', 'idea', null, 0), plan('Private dream', 'bucket', 'idea', null, 0), plan('See the aurora', 'bucket', 'idea')],
      milestones: [{ title: 'Private date', date: '2026-12-01', repeats_yearly: 0, shared: 0 }, { title: 'Our trip', date: '2026-12-05', repeats_yearly: 0, shared: 1 }],
    });
    const text = JSON.stringify(context);
    for (const secret of ['A private one', 'Secret gift', 'Private dream', 'Private date']) expect(text).not.toContain(secret);
    expect(context.memories).toEqual([{ title: 'Boracay', date: '2026-05-01', place: 'Boracay' }]);
    expect(context.plans?.map((p) => p.title)).toEqual(['Picnic']);
    expect(context.dreams).toEqual(['See the aurora']);
    expect(context.coming).toEqual([{ title: 'Our trip', date: '2026-12-05' }]);
  });

  test('coming up: milestones and birthdays within 90 days, soonest first, yearly ones on their next return', () => {
    const context = buildChatContext({
      ...base,
      milestones: [
        { title: 'First kiss', date: '2019-12-24', repeats_yearly: 1, shared: 1 },
        { title: 'Far away', date: '2027-06-01', repeats_yearly: 0, shared: 1 },
        { title: 'Long ago', date: '2020-01-01', repeats_yearly: 0, shared: 1 },
      ],
      people: [{ display_name: 'Leo', birthday: '1995-12-09' }, { display_name: 'Mia', birthday: '1996-06-03' }],
    });
    expect(context.coming).toEqual([
      { title: 'Leo\'s birthday', date: '2026-12-09' },
      { title: 'First kiss', date: '2026-12-24' },
    ]);
  });

  test('plans: dated ones first, finished and skipped ones left out, trips named as trips', () => {
    const context = buildChatContext({
      ...base,
      plans: [plan('Someday idea', 'date_idea', 'idea'), plan('Dinner', 'date_idea', 'planned', '2026-11-28T19:00:00.000Z'), plan('Beach', 'travel', 'planned', '2026-12-20T08:00:00.000Z'), plan('Done one', 'date_idea', 'done'), plan('Skipped', 'date_idea', 'skipped'), plan('Past', 'date_idea', 'planned', '2026-10-01T19:00:00.000Z')],
    });
    expect(context.plans).toEqual([
      { title: 'Dinner', kind: 'date idea', date: '2026-11-28' },
      { title: 'Beach', kind: 'trip', date: '2026-12-20' },
      { title: 'Someday idea', kind: 'date idea' },
    ]);
  });

  test('the three newest shared memories lead, lists are capped, and long text is clipped', () => {
    const memories = Array.from({ length: 12 }, (_, i) => memory(`Memory ${i}`, `2026-01-${String(i + 10).padStart(2, '0')}`));
    const context = buildChatContext({ ...base, memories, plans: [plan('x'.repeat(300), 'bucket', 'idea')] });
    expect(context.memories).toHaveLength(6);
    expect(context.memories?.[0].title).toBe('Memory 11');
    expect((context.dreams?.[0] ?? '').length).toBeLessThanOrEqual(80);
  });

  test('when apart: the next visit and its note, never when the mode is off', () => {
    const profile = { start_date: null, apart: 1 as const, next_visit: '2026-12-20', next_visit_note: 'Manila to Naga' };
    expect(buildChatContext({ ...base, profile }).apart).toEqual({ nextVisit: '2026-12-20', note: 'Manila to Naga' });
    expect(buildChatContext({ ...base, profile: { ...profile, apart: 0 } }).apart).toBeUndefined();
  });

  test('what the server reads back is the same, and junk is dropped, never an error', () => {
    const context = buildChatContext({ ...base, memories: [memory('Boracay', '2026-05-01')] });
    expect(cleanChatContext(JSON.parse(JSON.stringify(context)))).toEqual(context);
    expect(cleanChatContext(null)).toBeUndefined();
    expect(cleanChatContext({ today: 'yesterday' })).toBeUndefined();
    expect(cleanChatContext({ today: '2026-11-23', coming: [{ title: 'x', date: 'soon' }, 5, null], plans: 'no', dreams: [1, '  ', 'ok'], extra: 'ignored', apart: { nextVisit: 'x' } })).toEqual({ today: '2026-11-23', dreams: ['ok'] });
  });
});
