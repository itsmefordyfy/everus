import { describe, expect, jest, test } from '@jest/globals';

import type { CompanionRequest } from '../lib/protocol';
import { askEvy } from './companion-client';

const DRAFT: Extract<CompanionRequest, { mode: 'draft' }> = { mode: 'draft', kind: 'message', intent: 'Thank you', tone: 'gentle' };
const respond = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const deps = (fetcher: typeof fetch, token: string | null = 'tok') => ({ fetcher, token: async () => token, endpoint: 'http://dev/api/companion', configured: true });

describe('askEvy', () => {
  test('not configured: nothing is sent', async () => {
    const fetcher = jest.fn<typeof fetch>();
    expect(await askEvy(DRAFT, { ...deps(fetcher), configured: false })).toEqual({ ok: false, error: 'not_configured' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  test('no identity on this phone reads as not linked', async () => {
    const fetcher = jest.fn<typeof fetch>();
    expect(await askEvy(DRAFT, deps(fetcher, null))).toEqual({ ok: false, error: 'not_linked' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  test('sends the token and the request, and reads a checked result', async () => {
    const fetcher = jest.fn<typeof fetch>(async () => respond(200, { mode: 'draft', result: { drafts: ['Thank you, love.'] }, usage: { used: 3, limit: 100 } }));
    expect(await askEvy(DRAFT, deps(fetcher))).toEqual({ ok: true, mode: 'draft', result: { drafts: ['Thank you, love.'] }, usage: { used: 3, limit: 100 } });
    const [, init] = fetcher.mock.calls[0];
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer tok');
    expect(JSON.parse(String(init?.body))).toEqual(DRAFT);
  });

  test('server errors come back as their codes; unknown ones as unknown', async () => {
    const fetcher = jest.fn<typeof fetch>(async () => respond(429, { error: 'limit', usage: { used: 100, limit: 100 } }));
    expect(await askEvy(DRAFT, deps(fetcher))).toEqual({ ok: false, error: 'limit', usage: { used: 100, limit: 100 } });
    fetcher.mockImplementation(async () => respond(403, { error: 'no_plan' }));
    expect(await askEvy(DRAFT, deps(fetcher))).toEqual({ ok: false, error: 'no_plan' });
    fetcher.mockImplementation(async () => respond(418, { error: 'teapot' }));
    expect(await askEvy(DRAFT, deps(fetcher))).toEqual({ ok: false, error: 'unknown' });
  });

  test('a reply for another mode, or one that fails the checks, is bad_reply', async () => {
    const fetcher = jest.fn<typeof fetch>(async () => respond(200, { mode: 'gifts', result: { ideas: [] } }));
    expect(await askEvy(DRAFT, deps(fetcher))).toEqual({ ok: false, error: 'bad_reply' });
    fetcher.mockImplementation(async () => respond(200, { mode: 'draft', result: { drafts: [] } }));
    expect(await askEvy(DRAFT, deps(fetcher))).toEqual({ ok: false, error: 'bad_reply' });
  });

  test('memory matches the app never sent are dropped on the phone too', async () => {
    const request: Extract<CompanionRequest, { mode: 'memory_search' }> = { mode: 'memory_search', question: 'beach', memories: [{ id: 'm1', title: 'Beach', caption: null, date: '2025-01-01', place: null }] };
    const fetcher = jest.fn<typeof fetch>(async () => respond(200, { mode: 'memory_search', result: { matches: [{ id: 'm1', why: 'Beach' }, { id: 'other', why: 'x' }] }, usage: { used: 1, limit: 100 } }));
    expect(await askEvy(request, deps(fetcher))).toMatchObject({ ok: true, result: { matches: [{ id: 'm1', why: 'Beach' }] } });
  });

  test('no connection is offline; a slow server is timeout', async () => {
    const fetcher = jest.fn<typeof fetch>(async () => {
      throw new TypeError('Network request failed');
    });
    expect(await askEvy(DRAFT, deps(fetcher))).toEqual({ ok: false, error: 'offline' });
    fetcher.mockImplementation(async () => {
      const error = new Error('timed out');
      error.name = 'TimeoutError';
      throw error;
    });
    expect(await askEvy(DRAFT, deps(fetcher))).toEqual({ ok: false, error: 'timeout' });
  });
});
