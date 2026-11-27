import { describe, expect, test } from '@jest/globals';

import { chatTitle, chatTurns, decodeReply, encodeReply, lastExchange, type ChatMessage } from './history';

const message = (role: 'user' | 'assistant', body: string, i = 0): ChatMessage => ({ id: `m${i}`, role, body, createdAt: `2026-11-22T10:0${i}:00Z` });

describe('history', () => {
  test('a stored reply reads back through the same checks', () => {
    const body = encodeReply('gifts', { ideas: [{ title: 'Tea set', why: 'She loves oolong', priceRange: '₱800–₱1,500' }] });
    expect(decodeReply(body)).toEqual({ mode: 'gifts', result: { ideas: [{ title: 'Tea set', why: 'She loves oolong', priceRange: '₱800–₱1,500' }] } });
    expect(decodeReply('{"v":2}')).toBeNull();
    expect(decodeReply('plain text')).toBeNull();
    expect(decodeReply(JSON.stringify({ v: 1, mode: 'gifts', result: { ideas: [] } }))).toBeNull();
  });

  test('chat turns: the latest that fit, starting with the person, ending with the new message', () => {
    const history: ChatMessage[] = [];
    for (let i = 0; i < 8; i += 1) {
      history.push(message('user', `question ${i}`, i));
      history.push(message('assistant', encodeReply('chat', { reply: `answer ${i} ${'x'.repeat(900)}` }), i));
    }
    const turns = chatTurns(history, 'new question');
    expect(turns.length).toBeLessThanOrEqual(12);
    expect(turns[0].role).toBe('user');
    expect(turns.at(-1)).toEqual({ role: 'user', text: 'new question' });
    expect(turns.filter((turn) => turn.role === 'assistant').every((turn) => turn.text.length <= 500)).toBe(true);
  });

  test('the first message, or an unreadable reply, still makes a valid chat', () => {
    expect(chatTurns([], 'Hi')).toEqual([{ role: 'user', text: 'Hi' }]);
    expect(chatTurns([message('user', 'Hi'), message('assistant', 'garbled')], 'Again')).toEqual([
      { role: 'user', text: 'Hi' },
      { role: 'user', text: 'Again' },
    ]);
  });

  test('a chat’s title is the opening words', () => {
    expect(chatTitle('  How do I\n tell him  ')).toBe('How do I tell him');
    expect(chatTitle('a'.repeat(100)).length).toBeLessThanOrEqual(60);
  });

  test('asking again needs a reply that follows the person\'s message', () => {
    const history = [message('user', 'first', 0), message('assistant', 'one', 1), message('user', 'second', 2), message('assistant', 'two', 3)];
    const last = lastExchange(history);
    expect(last?.reply.id).toBe('m3');
    expect(last?.question.body).toBe('second');
    expect(last?.before.map((m) => m.id)).toEqual(['m0', 'm1']);
    // Nothing to redo while the person's message has no answer, in an empty chat, or on a lone reply.
    expect(lastExchange(history.slice(0, 3))).toBeNull();
    expect(lastExchange([])).toBeNull();
    expect(lastExchange([message('assistant', 'hi')])).toBeNull();
  });
});
