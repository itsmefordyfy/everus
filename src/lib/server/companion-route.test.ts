import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { POST } from '@/app/api/companion+api';

import { resetModelRest } from './gemini';

/**
 * Ask Evy's route with Gemini and Supabase faked behind `fetch`: nothing here reaches a network service or uses a real
 * key (the owner's Gemini key is not to be used until they say so).
 */
const SUPABASE = 'https://project.supabase.test';
const COUPLE = '11111111-2222-4333-8444-555555555555';
const USER = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const TOKEN = 'header.payload.signature';

type Fake = {
  user: { id: string } | null;
  member: { couple_id: string; member_id: string } | null;
  members: string[];
  aiUntil: string | null;
  consent: Record<string, string>;
  take: { allowed: boolean; used: number; limit: number };
  /** The free messages' table: unit → status. */
  free: Map<string, 'pending' | 'completed'>;
  gemini: { status: number; body: unknown }[];
  supabaseDown: boolean;
};

let fake: Fake;
const geminiCalls: { url: string; body: Record<string, unknown> }[] = [];
const rpcCalls: { name: string; args: Record<string, unknown> }[] = [];

const geminiReply = (value: unknown) => ({ status: 200, body: { candidates: [{ content: { parts: [{ text: typeof value === 'string' ? value : JSON.stringify(value) }] } }] } });

const respond = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  if (url.startsWith('https://generativelanguage.googleapis.com/')) {
    geminiCalls.push({ url, body: JSON.parse(String(init?.body)) as Record<string, unknown> });
    const next = fake.gemini.shift() ?? geminiReply({ drafts: ['Fallback'] });
    return respond(next.status, next.body);
  }
  if (!url.startsWith(SUPABASE)) throw new Error(`unexpected fetch ${url}`);
  if (fake.supabaseDown) return respond(503, { message: 'unavailable' });
  const path = decodeURIComponent(url.slice(SUPABASE.length));
  if (path === '/auth/v1/user') {
    const auth = new Headers(init?.headers).get('authorization');
    return fake.user && auth === `Bearer ${TOKEN}` ? respond(200, fake.user) : respond(401, { message: 'bad_jwt' });
  }
  if (path.startsWith('/rest/v1/everus_members?select=couple_id,member_id')) return respond(200, fake.member ? [fake.member] : []);
  if (path.startsWith('/rest/v1/everus_members?select=member_id')) return respond(200, fake.members.map((member_id) => ({ member_id })));
  if (path.startsWith('/rest/v1/everus_couples')) return respond(200, [{ ai_until: fake.aiUntil }]);
  if (path.startsWith('/rest/v1/everus_records')) {
    return respond(
      200,
      Object.entries(fake.consent).map(([memberId, value]) => ({ id: `ai-consent:${memberId}`, data: { gate: 'ai-consent', member_id: memberId, value } })),
    );
  }
  if (path.startsWith('/rest/v1/rpc/')) {
    const name = path.slice('/rest/v1/rpc/'.length);
    const args = JSON.parse(String(init?.body)) as Record<string, unknown>;
    rpcCalls.push({ name, args });
    if (name.startsWith('everus_ai_free_')) return respond(200, freeRpc(name, args));
    return respond(200, fake.take);
  }
  throw new Error(`unexpected Supabase path ${path}`);
});

/** The SQL functions' rules (tested for real in scripts/sql-tests/ai-free.test.sql), in memory. */
function freeRpc(name: string, args: Record<string, unknown>): unknown {
  const unit = String(args.p_unit ?? '');
  const limit = Number(args.p_limit ?? 3);
  const used = () => fake.free.size;
  if (name === 'everus_ai_free_usage') return { used: used(), limit };
  if (name === 'everus_ai_free_begin') {
    if (fake.free.has(unit)) return { allowed: true, reused: true, used: used(), limit };
    if (used() >= limit) return { allowed: false, used: used(), limit };
    fake.free.set(unit, 'pending');
    return { allowed: true, reused: false, used: used(), limit };
  }
  if (name === 'everus_ai_free_complete') fake.free.set(unit, 'completed');
  if (name === 'everus_ai_free_release' && fake.free.get(unit) === 'pending') fake.free.delete(unit);
  return null;
}

const ask = (body: unknown, headers: Record<string, string> = { authorization: `Bearer ${TOKEN}` }) =>
  POST(new Request('http://localhost/api/companion', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }));

const json = async (response: Response) => (await response.json()) as Record<string, unknown>;

const DRAFT = { mode: 'draft', kind: 'apology', intent: 'I was late to our dinner', tone: 'heartfelt' };

describe('Ask Evy’s route', () => {
  const env = { ...process.env };
  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.SUPABASE_URL = SUPABASE;
    process.env.SUPABASE_SECRET_KEY = 'service-secret';
    for (const name of ['GEMINI_MODELS', 'GEMINI_CHAT_MODELS', 'EVERUS_AI_DAILY_LIMIT', 'EVERUS_AI_FREE_LIMIT', 'EXPO_PUBLIC_SUPABASE_URL']) delete process.env[name];
    fake = {
      user: { id: USER },
      member: { couple_id: COUPLE, member_id: 'me-1' },
      members: ['me-1', 'partner-1'],
      aiUntil: new Date(Date.now() + 86_400_000).toISOString(),
      consent: {},
      take: { allowed: true, used: 1, limit: 100 },
      free: new Map(),
      gemini: [],
      supabaseDown: false,
    };
    geminiCalls.length = 0;
    rpcCalls.length = 0;
    fetchMock.mockClear();
    resetModelRest();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  test('503 not_configured without the Gemini key or Supabase, calling nothing', async () => {
    delete process.env.GEMINI_API_KEY;
    let response = await ask(DRAFT);
    expect(response.status).toBe(503);
    expect(await json(response)).toEqual({ error: 'not_configured' });
    process.env.GEMINI_API_KEY = '  ';
    expect((await ask(DRAFT)).status).toBe(503);
    process.env.GEMINI_API_KEY = 'test-key';
    delete process.env.SUPABASE_SECRET_KEY;
    response = await ask(DRAFT);
    expect(await json(response)).toEqual({ error: 'not_configured' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('401 without a token, or with one Supabase doesn’t confirm', async () => {
    let response = await ask(DRAFT, {});
    expect(response.status).toBe(401);
    expect(await json(response)).toEqual({ error: 'not_signed_in' });
    expect(fetchMock).not.toHaveBeenCalled();
    fake.user = null;
    response = await ask(DRAFT);
    expect(response.status).toBe(401);
    expect(geminiCalls).toHaveLength(0);
  });

  test('400 for a bad body, before anything is asked of Supabase or Gemini', async () => {
    for (const body of ['{not json', { mode: 'draft' }, { mode: 'nope' }, []]) {
      const response = await ask(body);
      expect(response.status).toBe(400);
      expect(await json(response)).toEqual({ error: 'bad_request' });
    }
    const huge = await ask({ ...DRAFT, context: 'x'.repeat(300_000) });
    expect(huge.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('403 not_linked for a phone with no couple', async () => {
    fake.member = null;
    const response = await ask(DRAFT);
    expect(response.status).toBe(403);
    expect(await json(response)).toEqual({ error: 'not_linked' });
    expect(geminiCalls).toHaveLength(0);
  });

  test('403 no_plan when the couple has no EverUs AI, or it ran out', async () => {
    fake.aiUntil = null;
    let response = await ask(DRAFT);
    expect(response.status).toBe(403);
    expect(await json(response)).toEqual({ error: 'no_plan' });
    fake.aiUntil = new Date(Date.now() - 1000).toISOString();
    response = await ask(DRAFT);
    expect(await json(response)).toEqual({ error: 'no_plan' });
    expect(rpcCalls).toHaveLength(0);
    expect(geminiCalls).toHaveLength(0);
  });

  test('429 limit over the couple’s fair use, with the day’s usage, and Gemini is not asked', async () => {
    fake.take = { allowed: false, used: 100, limit: 100 };
    const response = await ask(DRAFT);
    expect(response.status).toBe(429);
    expect(await json(response)).toEqual({ error: 'limit', usage: { used: 100, limit: 100 }, quota: { plan: 'pro' } });
    expect(rpcCalls).toEqual([{ name: 'everus_ai_take', args: { p_couple: COUPLE, p_limit: 100 } }]);
    expect(geminiCalls).toHaveLength(0);
  });

  test('EVERUS_AI_DAILY_LIMIT overrides the fair-use number', async () => {
    process.env.EVERUS_AI_DAILY_LIMIT = '20';
    fake.gemini = [geminiReply({ drafts: ['I’m sorry.'] })];
    await ask(DRAFT);
    expect(rpcCalls[0].args).toEqual({ p_couple: COUPLE, p_limit: 20 });
  });

  test('503 unavailable when Supabase is down', async () => {
    fake.supabaseDown = true;
    const response = await ask(DRAFT);
    // An unconfirmable token reads as not signed in; any later Supabase failure is unavailable.
    expect([401, 503]).toContain(response.status);
    fake.supabaseDown = false;
    fetchMock.mockImplementationOnce(async () => respond(200, { id: USER })).mockImplementationOnce(async () => respond(500, { message: 'boom' }));
    const later = await ask(DRAFT);
    expect(later.status).toBe(503);
    expect(await json(later)).toEqual({ error: 'unavailable' });
  });

  test('happy path, draft: Evy’s drafts with the day’s usage; the system prompt and the request reach Gemini', async () => {
    fake.gemini = [geminiReply({ drafts: ['I’m sorry I was late. You matter more than my excuses.', 'I’m sorry.'] })];
    const response = await ask(DRAFT);
    expect(response.status).toBe(200);
    expect(await json(response)).toEqual({ mode: 'draft', result: { drafts: ['I’m sorry I was late. You matter more than my excuses.', 'I’m sorry.'] }, usage: { used: 1, limit: 100 }, quota: { plan: 'pro' } });
    expect(geminiCalls).toHaveLength(1);
    expect(geminiCalls[0].url).toContain('gemini-3.1-flash-lite:generateContent');
    expect(JSON.stringify(geminiCalls[0].body)).toContain('I was late to our dinner');
  });

  test('happy path per mode', async () => {
    const cases: [Record<string, unknown>, unknown, Record<string, unknown>][] = [
      [{ mode: 'starters', theme: 'dreams' }, { starters: ['What would you do with a free year?'] }, { starters: ['What would you do with a free year?'] }],
      [
        { mode: 'date_ideas', budget: '₱1,500', place: 'Quezon City', interests: ['food'], availability: 'Friday' },
        { ideas: [{ title: 'Food crawl', summary: 'You both love food.', itinerary: ['Snack', 'Dessert'], cost: '₱1,200' }] },
        { ideas: [{ title: 'Food crawl', summary: 'You both love food.', itinerary: ['Snack', 'Dessert'], cost: '₱1,200' }] },
      ],
      [{ mode: 'gifts', preferences: 'Loves plants' }, { ideas: [{ title: 'Kokedama', why: 'For the plant lover', priceRange: '₱500–₱900' }] }, { ideas: [{ title: 'Kokedama', why: 'For the plant lover', priceRange: '₱500–₱900' }] }],
      [
        { mode: 'memory_search', question: 'our beach trip', memories: [{ id: 'm1', title: 'La Union', caption: 'Surf', date: '2025-04-02', place: 'San Juan' }] },
        { matches: [{ id: 'm1', why: 'A beach trip' }, { id: 'ghost', why: 'x' }] },
        { matches: [{ id: 'm1', why: 'A beach trip' }] },
      ],
      [
        { mode: 'recap', year: 2025, memories: [{ title: 'La Union', caption: null, date: '2025-04-02', place: null }], milestones: [{ title: 'Moved in', date: '2025-09-01' }] },
        { title: 'Our 2025', sections: [{ heading: 'Summer', body: 'La Union.' }], closing: null },
        { title: 'Our 2025', sections: [{ heading: 'Summer', body: 'La Union.' }], closing: null },
      ],
      [{ mode: 'chat', messages: [{ role: 'user', text: 'Hi Evy' }] }, 'Hi! What’s on your mind?', { reply: 'Hi! What’s on your mind?' }],
    ];
    for (const [body, reply, expected] of cases) {
      fake.gemini = [geminiReply(reply)];
      const response = await ask(body);
      expect(response.status).toBe(200);
      expect(await json(response)).toEqual({ mode: body.mode, result: expected, usage: { used: 1, limit: 100 }, quota: { plan: 'pro' } });
    }
    // The chat uses the best-first chain.
    expect(geminiCalls.at(-1)?.url).toContain('gemini-3.8-flash:generateContent');
  });

  test('check-in summary: refused unless both partners’ consent rows say yes, then summarized', async () => {
    const body = { mode: 'checkin_summary', consent: { me: true, partner: true }, week: '2026-W47', answers: [{ question: 'Best moment?', mine: 'Our walk', partner: 'Pancakes' }] };
    // The request flags alone aren't enough: the server reads both rows.
    fake.consent = { 'me-1': 'yes' };
    let response = await ask(body);
    expect(response.status).toBe(403);
    expect(await json(response)).toEqual({ error: 'consent_required' });
    fake.consent = { 'me-1': 'yes', 'partner-1': 'no' };
    expect((await ask(body)).status).toBe(403);
    // Without the flags the request is refused before Supabase is read.
    fetchMock.mockClear();
    response = await ask({ ...body, consent: { me: true } });
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(rpcCalls).toHaveLength(0);

    fake.consent = { 'me-1': 'yes', 'partner-1': 'yes' };
    fake.gemini = [geminiReply({ summary: 'A gentle, connected week.', highlights: ['Walks'], suggestion: 'Plan a slow Sunday.' })];
    response = await ask(body);
    expect(response.status).toBe(200);
    expect(await json(response)).toMatchObject({ mode: 'checkin_summary', result: { summary: 'A gentle, connected week.' } });
  });

  test('Gemini busy on every model → 503 busy; a refused key → 503 unavailable; a broken reply → 502 bad_reply', async () => {
    fake.gemini = Array.from({ length: 4 }, () => ({ status: 429, body: { error: { status: 'RESOURCE_EXHAUSTED' } } }));
    let response = await ask(DRAFT);
    expect(response.status).toBe(503);
    expect(await json(response)).toEqual({ error: 'busy', usage: { used: 1, limit: 100 }, quota: { plan: 'pro' } });
    expect(geminiCalls).toHaveLength(4);

    resetModelRest();
    fake.gemini = [{ status: 400, body: { error: { message: 'API key not valid', details: [{ reason: 'API_KEY_INVALID' }] } } }];
    response = await ask(DRAFT);
    expect(await json(response)).toMatchObject({ error: 'unavailable' });

    resetModelRest();
    fake.gemini = [geminiReply('Sure! Here are some drafts…')];
    response = await ask(DRAFT);
    expect(response.status).toBe(502);
    expect(await json(response)).toMatchObject({ error: 'bad_reply' });
  });

  test('never logs what the person wrote', async () => {
    const logged = jest.spyOn(console, 'error');
    fake.gemini = [geminiReply('no json')];
    await ask({ ...DRAFT, intent: 'SECRET-INTENT-WORDS' });
    for (const call of logged.mock.calls) expect(JSON.stringify(call)).not.toContain('SECRET-INTENT-WORDS');
  });

  describe('without Pro: 3 free chat messages in all', () => {
    const chat = (conversationId: string, ...questions: string[]) => ({
      mode: 'chat',
      conversationId,
      messages: questions.flatMap((text, index) => (index === questions.length - 1 ? [{ role: 'user', text }] : [{ role: 'user', text }, { role: 'assistant', text: 'Mm.' }])),
    });
    beforeEach(() => {
      fake.aiUntil = null;
    });

    test('three messages are answered, the fourth is refused before Gemini, in a new chat too', async () => {
      for (const [id, questions] of [['c1', ['Hi']], ['c1', ['Hi', 'How do I say sorry?']], ['c2', ['Date ideas?']]] as const) {
        fake.gemini = [geminiReply('Of course.')];
        const response = await ask(chat(id, ...questions));
        expect(response.status).toBe(200);
        expect((await json(response)).quota).toMatchObject({ plan: 'free', limit: 3 });
      }
      expect([...fake.free.values()]).toEqual(['completed', 'completed', 'completed']);
      const before = geminiCalls.length;
      const response = await ask(chat('c3', 'One more?'));
      expect(response.status).toBe(429);
      expect(await json(response)).toEqual({ error: 'free_limit', quota: { plan: 'free', used: 3, limit: 3 } });
      expect(geminiCalls).toHaveLength(before);
    });

    test('works for a phone in no couple, counted per person', async () => {
      fake.member = null;
      fake.gemini = [geminiReply('Hello!')];
      const response = await ask(chat('solo1', 'Hi Evy'));
      expect(response.status).toBe(200);
      expect(await json(response)).toEqual({ mode: 'chat', result: { reply: 'Hello!' }, usage: { used: 1, limit: 3 }, quota: { plan: 'free', used: 1, limit: 3 } });
      expect(rpcCalls.find((call) => call.name === 'everus_ai_free_begin')?.args).toEqual({ p_user: USER, p_unit: 'solo1-m1', p_limit: 3 });
    });

    test('asking the same question again reuses its message', async () => {
      fake.gemini = [geminiReply('First.'), geminiReply('Second.')];
      await ask(chat('c1', 'Hi'));
      const again = await ask(chat('c1', 'Hi'));
      expect(again.status).toBe(200);
      expect((await json(again)).quota).toEqual({ plan: 'free', used: 1, limit: 3 });
      expect(fake.free.size).toBe(1);
    });

    test('a failed answer gives its message back', async () => {
      fake.gemini = Array.from({ length: 4 }, () => ({ status: 429, body: { error: { status: 'RESOURCE_EXHAUSTED' } } }));
      let response = await ask(chat('c1', 'Hi'));
      expect(response.status).toBe(503);
      expect((await json(response)).quota).toEqual({ plan: 'free', used: 0, limit: 3 });
      expect(fake.free.size).toBe(0);
      resetModelRest();
      fake.gemini = [{ status: 200, body: { candidates: [] } }];
      response = await ask(chat('c1', 'Hi'));
      expect(fake.free.size).toBe(0);
    });

    test('the other modes stay Pro; an older app that names no chat is refused as before', async () => {
      let response = await ask(DRAFT);
      expect(await json(response)).toEqual({ error: 'no_plan' });
      response = await ask({ mode: 'chat', messages: [{ role: 'user', text: 'Hi' }] });
      expect(await json(response)).toEqual({ error: 'no_plan' });
      fake.member = null;
      response = await ask(DRAFT);
      expect(await json(response)).toEqual({ error: 'not_linked' });
      expect(geminiCalls).toHaveLength(0);
      expect(rpcCalls).toHaveLength(0);
    });

    test('EVERUS_AI_FREE_LIMIT overrides the number', async () => {
      process.env.EVERUS_AI_FREE_LIMIT = '1';
      fake.gemini = [geminiReply('Hi.')];
      await ask(chat('c1', 'Hi'));
      expect(await json(await ask(chat('c2', 'Hi')))).toMatchObject({ error: 'free_limit', quota: { used: 1, limit: 1 } });
    });

    test('usage: what is left, counting nothing; Pro answers plan pro', async () => {
      let response = await ask({ mode: 'usage' });
      expect(await json(response)).toEqual({ quota: { plan: 'free', used: 0, limit: 3 } });
      expect(fake.free.size).toBe(0);
      fake.aiUntil = new Date(Date.now() + 86_400_000).toISOString();
      response = await ask({ mode: 'usage' });
      expect(await json(response)).toEqual({ quota: { plan: 'pro' } });
      expect((await ask({ mode: 'usage' }, {})).status).toBe(401);
    });

    test('a bad chat id is refused', async () => {
      const response = await ask({ ...chat('c1', 'Hi'), conversationId: 'bad id!' });
      expect(response.status).toBe(400);
    });
  });
});
