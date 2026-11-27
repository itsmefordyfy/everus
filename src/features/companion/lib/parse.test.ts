import { describe, expect, test } from '@jest/globals';

import { parseCompanionReply, readJsonObject } from './parse';
import { validateCompanionRequest, type CompanionRequest } from './protocol';

const request = (body: Record<string, unknown>): CompanionRequest => {
  const result = validateCompanionRequest(body);
  if (!result.ok) throw new Error('invalid');
  return result.request;
};
const json = (value: unknown) => JSON.stringify(value);

describe('parseCompanionReply', () => {
  test('drafts: trims, removes duplicates, at most three', () => {
    const req = request({ mode: 'draft', kind: 'message', intent: 'Thanks', tone: 'gentle' });
    expect(parseCompanionReply(req, json({ drafts: [' Thank you. ', 'Thank you.', 'You made my day.', 'Third', 'Fourth'] }))).toEqual({ drafts: ['Thank you.', 'You made my day.', 'Third'] });
    expect(parseCompanionReply(req, json({ drafts: [] }))).toBeNull();
    expect(parseCompanionReply(req, 'not json')).toBeNull();
  });

  test('reads JSON inside a code fence', () => {
    expect(readJsonObject('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(readJsonObject('[1,2]')).toBeNull();
  });

  test('date ideas keep only complete ideas', () => {
    const req = request({ mode: 'date_ideas', interests: [] });
    const reply = parseCompanionReply(req, json({ ideas: [{ title: 'Picnic', summary: 'Easy and sweet.', itinerary: ['Pack', 'Go'], cost: '' }, { title: 'No summary' }, 'junk'] }));
    expect(reply).toEqual({ ideas: [{ title: 'Picnic', summary: 'Easy and sweet.', itinerary: ['Pack', 'Go'], cost: null }] });
  });

  test('gifts need a title, a reason and a price range', () => {
    const req = request({ mode: 'gifts', preferences: 'Coffee' });
    expect(parseCompanionReply(req, json({ ideas: [{ title: 'Hand grinder', why: 'For the coffee', priceRange: '₱1,500–₱3,000' }, { title: 'x', why: 'y' }] }))).toEqual({
      ideas: [{ title: 'Hand grinder', why: 'For the coffee', priceRange: '₱1,500–₱3,000' }],
    });
  });

  test('memory search keeps only ids that were sent, once each', () => {
    const req = request({ mode: 'memory_search', question: 'beach', memories: [{ id: 'a', title: 'Beach', caption: null, date: '2025-01-01', place: null }, { id: 'b', title: 'City', caption: null, date: '2025-02-01', place: null }] });
    expect(parseCompanionReply(req, json({ matches: [{ id: 'a', why: 'A beach day' }, { id: 'zzz', why: 'made up' }, { id: 'a', why: 'again' }] }))).toEqual({ matches: [{ id: 'a', why: 'A beach day' }] });
    expect(parseCompanionReply(req, json({ matches: [] }))).toEqual({ matches: [] });
    expect(parseCompanionReply(req, json({}))).toBeNull();
  });

  test('a recap needs a title and at least one section', () => {
    const req = request({ mode: 'recap', year: 2026, memories: [{ title: 'Paris', caption: null, date: '2026-05-01', place: null }], milestones: [] });
    expect(parseCompanionReply(req, json({ title: 'Our 2026', sections: [{ heading: 'Spring', body: 'Paris.' }], closing: 'More to come.' }))).toEqual({
      title: 'Our 2026',
      sections: [{ heading: 'Spring', body: 'Paris.' }],
      closing: 'More to come.',
    });
    expect(parseCompanionReply(req, json({ title: 'Our 2026', sections: [] }))).toBeNull();
  });

  test('a check-in summary needs its summary', () => {
    const req = request({ mode: 'checkin_summary', consent: { me: true, partner: true }, week: '2026-W47', answers: [{ question: 'Q', mine: 'a', partner: 'b' }] });
    expect(parseCompanionReply(req, json({ summary: 'A warm week.', highlights: ['Walks'], suggestion: null }))).toEqual({ summary: 'A warm week.', highlights: ['Walks'], suggestion: null });
    expect(parseCompanionReply(req, json({ highlights: ['Walks'] }))).toBeNull();
  });

  test('chat replies are plain text, capped; blank is no reply', () => {
    const req = request({ mode: 'chat', messages: [{ role: 'user', text: 'Hi' }] });
    expect(parseCompanionReply(req, '  Hello **you**.  ')).toEqual({ reply: 'Hello **you**.' });
    expect(parseCompanionReply(req, '   ')).toBeNull();
    const long = parseCompanionReply(req, 'x'.repeat(9000));
    expect(long && 'reply' in long ? long.reply.length : 0).toBeLessThanOrEqual(4000);
  });
});
