import { describe, expect, test } from '@jest/globals';

import { validateCompanionRequest } from './protocol';
import { checkinPairs, checkinSummaryRequest, consentStatus, journalAttachment, memorySearchRequest, recapRequest, yearsWithMoments } from './request-builders';

const memory = (id: string, happened_on: string, extra: Partial<{ title: string; caption: string | null; place_name: string | null; is_favorite: 0 | 1 }> = {}) => ({
  id,
  title: extra.title ?? `Memory ${id}`,
  caption: extra.caption ?? null,
  happened_on,
  place_name: extra.place_name ?? null,
  is_favorite: extra.is_favorite ?? (0 as const),
});

describe('memorySearchRequest', () => {
  test('newest first, only the fields Evy needs, and it passes the server’s checks', () => {
    const request = memorySearchRequest('  the beach  ', [memory('a', '2024-01-01'), memory('b', '2025-06-01', { caption: 'Sunset', place_name: 'La Union' })]);
    expect(request).toEqual({
      mode: 'memory_search',
      question: 'the beach',
      memories: [
        { id: 'b', title: 'Memory b', caption: 'Sunset', date: '2025-06-01', place: 'La Union' },
        { id: 'a', title: 'Memory a', caption: null, date: '2024-01-01', place: null },
      ],
    });
    expect(validateCompanionRequest(request).ok).toBe(true);
  });

  test('caps the list and long captions; nothing to search is null', () => {
    const rows = Array.from({ length: 350 }, (_, i) => memory(`m${i}`, '2025-01-01', { caption: 'x'.repeat(900) }));
    const request = memorySearchRequest('q', rows);
    expect(request?.memories).toHaveLength(300);
    expect(request?.memories[0].caption?.length).toBeLessThanOrEqual(500);
    expect(validateCompanionRequest(request).ok).toBe(true);
    expect(memorySearchRequest('q', [])).toBeNull();
    expect(memorySearchRequest('   ', [memory('a', '2025-01-01')])).toBeNull();
  });
});

describe('recapRequest', () => {
  test('only that year, favorites kept first when there are too many, then told in date order', () => {
    const rows = [memory('late', '2025-12-01'), memory('early', '2025-01-05', { is_favorite: 1 }), memory('other', '2024-05-01')];
    const request = recapRequest(2025, rows, [{ title: 'Moved in', date: '2025-09-01' }, { title: 'First date', date: '2020-02-14' }]);
    expect(request?.memories.map((item) => item.date)).toEqual(['2025-01-05', '2025-12-01']);
    expect(request?.milestones).toEqual([{ title: 'Moved in', date: '2025-09-01' }]);
    expect(validateCompanionRequest(request).ok).toBe(true);
    const many = Array.from({ length: 80 }, (_, i) => memory(`m${i}`, `2025-03-${String((i % 28) + 1).padStart(2, '0')}`, { is_favorite: i === 79 ? 1 : 0 }));
    const capped = recapRequest(2025, many, []);
    expect(capped?.memories).toHaveLength(60);
    expect(capped?.memories.some((item) => item.title === 'Memory m79')).toBe(true);
    expect(recapRequest(2023, rows, [])).toBeNull();
  });

  test('years with moments, newest first', () => {
    expect(yearsWithMoments(['2025-01-01', '2024-02-02', 'bad'], ['2026-03-03'])).toEqual([2026, 2025, 2024]);
  });
});

describe('consent and check-ins', () => {
  const consentRow = (member_id: string, value: string) => ({ gate: 'ai-consent', member_id, value });

  test('both only when both rows say yes', () => {
    expect(consentStatus([], 'me')).toEqual({ me: null, partner: null, both: false });
    expect(consentStatus([consentRow('me', 'yes')], 'me')).toEqual({ me: 'yes', partner: null, both: false });
    expect(consentStatus([consentRow('me', 'yes'), consentRow('them', 'no')], 'me')).toEqual({ me: 'yes', partner: 'no', both: false });
    expect(consentStatus([consentRow('me', 'yes'), consentRow('them', 'yes')], 'me').both).toBe(true);
  });

  const week = '2026-W47';
  const answers = [
    { gate: `checkin:${week}`, member_id: 'me', value: JSON.stringify({ mood: 4, appreciated: 'The walk', need: '', hope: 'A slow Sunday' }) },
    { gate: `checkin:${week}`, member_id: 'them', value: JSON.stringify({ mood: 5, appreciated: 'Breakfast in bed', need: 'Sleep', hope: '' }) },
    { gate: 'checkin:2026-W46', member_id: 'them', value: JSON.stringify({ mood: 1, appreciated: 'Last week', need: '', hope: '' }) },
    consentRow('me', 'yes'),
  ];

  test('pairs this week’s answers question by question, leaving out other weeks and the consent rows', () => {
    const pairs = checkinPairs(answers, week, 'me');
    expect(pairs).toEqual([
      { question: 'How the week felt, from 1 (hard) to 5 (wonderful)', mine: '4', partner: '5' },
      { question: 'Something I appreciated this week', mine: 'The walk', partner: 'Breakfast in bed' },
      { question: 'Something I need', mine: null, partner: 'Sleep' },
      { question: 'A hope for next week', mine: 'A slow Sunday', partner: null },
    ]);
    expect(JSON.stringify(pairs)).not.toContain('Last week');
  });

  test('the summary request is refused without both consents, and needs answers from both', () => {
    const pairs = checkinPairs(answers, week, 'me');
    expect(checkinSummaryRequest({ me: 'yes', partner: null, both: false }, week, pairs)).toBe('needs_consent');
    expect(checkinSummaryRequest({ me: 'yes', partner: 'yes', both: true }, week, [{ question: 'Q', mine: 'a', partner: null }])).toBe('nothing');
    const request = checkinSummaryRequest({ me: 'yes', partner: 'yes', both: true }, week, pairs);
    expect(request).toMatchObject({ mode: 'checkin_summary', consent: { me: true, partner: true }, week });
    expect(validateCompanionRequest(request).ok).toBe(true);
  });

  test('a journal entry becomes an attachment only when given, trimmed to its cap', () => {
    expect(journalAttachment({ title: '  ', body: '  ' })).toBeNull();
    const attachment = journalAttachment({ title: 'Tuesday', body: 'y'.repeat(5000) });
    expect(attachment?.kind).toBe('journal');
    expect(attachment?.body.length).toBeLessThanOrEqual(4000);
  });
});
