import { describe, expect, test } from '@jest/globals';

import { askEvy, askEvyQuota } from '../api/companion-client';
import { quotaOf } from './outcome';
import { freeMessagesLeft, freeMessageUnit, validateCompanionRequest } from './protocol';

describe('Ask Evy’s free messages (3 in all without Pro)', () => {
  test('a message is counted under its chat and question number; asking the same question again is the same unit', () => {
    const first = [{ role: 'user' as const, text: 'Hi' }];
    const second = [...first, { role: 'assistant' as const, text: 'Hello' }, { role: 'user' as const, text: 'Help me say sorry' }];
    expect(freeMessageUnit('chat-1', first)).toBe('chat-1-m1');
    expect(freeMessageUnit('chat-1', second)).toBe('chat-1-m2');
    expect(freeMessageUnit('chat-1', second)).toBe(freeMessageUnit('chat-1', second));
  });

  test('how many are left: never below 0, and nothing for Pro or an unknown quota', () => {
    expect(freeMessagesLeft({ plan: 'free', used: 1, limit: 3 })).toBe(2);
    expect(freeMessagesLeft({ plan: 'free', used: 5, limit: 3 })).toBe(0);
    expect(freeMessagesLeft({ plan: 'pro' })).toBeNull();
    expect(freeMessagesLeft(null)).toBeNull();
  });

  test('the server’s quota is read safely', () => {
    expect(quotaOf({ plan: 'free', used: 2, limit: 3 })).toEqual({ plan: 'free', used: 2, limit: 3 });
    expect(quotaOf({ plan: 'pro', used: 9 })).toEqual({ plan: 'pro' });
    expect(quotaOf({ plan: 'free', used: -1, limit: 3 })).toBeUndefined();
    expect(quotaOf({ plan: 'gold' })).toBeUndefined();
    expect(quotaOf(null)).toBeUndefined();
  });

  test('a chat names its conversation with an id the server accepts', () => {
    const body = { mode: 'chat', messages: [{ role: 'user', text: 'Hi' }] };
    expect(validateCompanionRequest({ ...body, conversationId: '6f1c2a90-1b2c-4d5e-8f90-123456789abc' })).toMatchObject({ ok: true, request: { conversationId: '6f1c2a90-1b2c-4d5e-8f90-123456789abc' } });
    expect(validateCompanionRequest(body)).toMatchObject({ ok: true });
    expect(validateCompanionRequest({ ...body, conversationId: 'no spaces!' })).toMatchObject({ ok: false, error: 'bad_request' });
  });

  test('the free chat may make the phone’s identity; other modes never do', async () => {
    const asked: boolean[] = [];
    const token = async (create: boolean) => {
      asked.push(create);
      return null;
    };
    const fetcher = (async () => new Response('{}')) as unknown as typeof fetch;
    expect(await askEvy({ mode: 'chat', messages: [{ role: 'user', text: 'Hi' }] }, { token, fetcher, configured: true, endpoint: 'http://dev/api/companion' })).toEqual({ ok: false, error: 'offline' });
    expect(await askEvy({ mode: 'starters', theme: 'dreams' }, { token, fetcher, configured: true, endpoint: 'http://dev/api/companion' })).toEqual({ ok: false, error: 'not_linked' });
    expect(asked).toEqual([true, false]);
  });

  test('usage: a phone with no identity has used none; the server’s answer otherwise', async () => {
    expect(await askEvyQuota({ token: async () => null, configured: true })).toEqual({ plan: 'free', used: 0, limit: 3 });
    const fetcher = (async () => new Response(JSON.stringify({ quota: { plan: 'free', used: 2, limit: 3 } }), { status: 200 })) as unknown as typeof fetch;
    expect(await askEvyQuota({ token: async () => 'tok', fetcher, configured: true, endpoint: 'http://dev/api/companion' })).toEqual({ plan: 'free', used: 2, limit: 3 });
    const old = (async () => new Response(JSON.stringify({ error: 'bad_request' }), { status: 400 })) as unknown as typeof fetch;
    expect(await askEvyQuota({ token: async () => 'tok', fetcher: old, configured: true, endpoint: 'http://dev/api/companion' })).toBeNull();
  });
});
