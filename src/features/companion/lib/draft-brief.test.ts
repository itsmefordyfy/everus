import { describe, expect, test } from '@jest/globals';

import { buildDraftBrief, cleanDrafts } from './draft-brief';
import { CAPS } from './protocol';

const base = { what: 'a short caption for a photo memory', hint: '', tone: 'playful' as const, partnerName: 'Leo', framing: 'text' as const };

describe('asking Evy for words', () => {
  test('a draft request names what is wanted, the hint and the tone', () => {
    const request = buildDraftBrief({ ...base, hint: ' our first sunrise together ' });
    expect(request).toMatchObject({ mode: 'draft', kind: 'message', tone: 'playful' });
    expect(request.intent).toContain('a short caption for a photo memory');
    expect(request.intent).toContain('our first sunrise together');
  });

  test('without a hint she is told to write from the heart', () => {
    expect(buildDraftBrief(base).intent).toContain('from the heart');
  });

  test('a note is told its greeting and sign-off are already there; other text is told it is not a message to send', () => {
    expect(buildDraftBrief({ ...base, framing: 'between' }).context).toMatch(/no greeting/);
    const text = buildDraftBrief(base).context ?? '';
    expect(text).toMatch(/not a message to send/);
    expect(text).toMatch(/no hashtags/);
  });

  test('what the person already filled in goes along, and the partner’s name', () => {
    const context = buildDraftBrief({ ...base, facts: 'Title: Boracay. Place: Boracay.' }).context ?? '';
    expect(context).toContain('Leo');
    expect(context).toContain('Title: Boracay');
    expect(buildDraftBrief({ ...base, partnerName: null }).context).not.toContain('partner\'s name');
  });

  test('everything is trimmed to the protocol’s caps', () => {
    const request = buildDraftBrief({ ...base, hint: 'x'.repeat(2000), facts: 'y'.repeat(3000), partnerName: 'L'.repeat(2000) });
    expect(request.intent.length).toBeLessThanOrEqual(CAPS.intent);
    expect((request.context ?? '').length).toBeLessThanOrEqual(CAPS.context);
  });
});

describe('the versions that come back', () => {
  test('trimmed, unique and at most three', () => {
    expect(cleanDrafts([' One. ', 'one.', 'Two.', 'Three.', 'Four.'], 'Leo')).toEqual(['One.', 'Two.', 'Three.']);
  });

  test('a greeting line of their own is dropped, the words stay; a one-line version is never emptied', () => {
    expect(cleanDrafts(['Dear Leo,\nI miss you.', 'Leo,\nThinking of you.', 'Hi love!\nSleep well.'], 'Leo')).toEqual(['I miss you.', 'Thinking of you.', 'Sleep well.']);
    expect(cleanDrafts(['Dear Leo,'], 'Leo')).toEqual(['Dear Leo,']);
  });

  test('anything that is not text is ignored', () => {
    expect(cleanDrafts([null, 3, {}, '', '   ', 'Real.'], null)).toEqual(['Real.']);
  });
});
