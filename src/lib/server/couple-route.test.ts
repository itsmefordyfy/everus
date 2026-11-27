import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { nextCouplePlan } from './couple';

/** Everything external is a fake: Supabase (Auth, REST, Storage), RevenueCat and Expo's push service. */

const ALICE = 'a0000000-0000-4000-8000-000000000001';
const BOB = 'b0000000-0000-4000-8000-000000000002';
const COUPLE = 'c0000000-0000-4000-8000-000000000003';
const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.payload.signature';
const BOB_PUSH = 'ExponentPushToken[bobbobbobbob123]';

type Call = { url: string; method: string; body: unknown; headers: Record<string, string> };
type Member = { couple_id: string; member_id: string; display_name: string; push_token: string | null; user_id: string };
type CoupleRow = { plus_until: string | null; ai_until: string | null; payer_user: string | null };

const HOUR = 3_600_000;

describe('couple route', () => {
  const env = { ...process.env };
  let POST: (request: Request) => Promise<Response>;
  let calls: Call[];
  let tokenUser: string | null;
  let members: Member[];
  let couple: CoupleRow;
  let rpcAnswers: Record<string, { status?: number; body: unknown }>;
  /** RevenueCat V1 entitlements per app user id; `status` set: RevenueCat answers that error. */
  let revenueCat: { status?: number; entitlements: Record<string, Record<string, { expires_date: string | null }>> };
  let expoTicket: object;
  let storage: Record<string, { name: string; id: string | null }[]>;
  let storageFails: boolean;

  const request = (body: unknown, token: string | null = TOKEN) =>
    new Request('http://localhost/api/couple', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const pushes = () => calls.filter((call) => call.url === 'https://exp.host/--/api/v2/push/send');
  const patches = () => calls.filter((call) => call.method === 'PATCH');
  const send = async (body: unknown, token?: string | null) => {
    const response = await POST(request(body, token));
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  };
  const param = (url: URL, name: string) => url.searchParams.get(name)?.replace(/^(eq|neq)\./, '') ?? null;

  beforeEach(() => {
    jest.resetModules();
    POST = jest.requireActual<typeof import('@/app/api/couple+api')>('@/app/api/couple+api').POST;
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    process.env.SUPABASE_URL = 'https://project.supabase.co';
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
    process.env.EXPO_PUBLIC_SUPABASE_KEY = 'sb_publishable_test';
    process.env.REVENUECAT_SECRET_KEY = 'rc_secret_test';
    delete process.env.REVENUECAT_PROJECT_ID;
    delete process.env.EXPO_ACCESS_TOKEN;
    calls = [];
    tokenUser = ALICE;
    members = [
      { couple_id: COUPLE, member_id: 'alice', display_name: 'Alice', push_token: 'ExponentPushToken[alicealice12]', user_id: ALICE },
      { couple_id: COUPLE, member_id: 'bob', display_name: 'Bob', push_token: BOB_PUSH, user_id: BOB },
    ];
    couple = { plus_until: null, ai_until: null, payer_user: null };
    rpcAnswers = {};
    revenueCat = { entitlements: {} };
    expoTicket = { status: 'ok', id: 'receipt-1' };
    storage = {};
    storageFails = false;

    global.fetch = jest.fn<typeof fetch>(async (input, init) => {
      const raw = String(input);
      const url = new URL(raw);
      const headers = Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>).map(([key, value]) => [key.toLowerCase(), value]));
      const method = init?.method ?? 'GET';
      calls.push({ url: raw, method, body: init?.body ? JSON.parse(String(init.body)) : null, headers });

      if (url.pathname === '/auth/v1/user') return tokenUser ? json({ id: tokenUser }) : json({ msg: 'invalid JWT' }, 401);
      if (url.pathname.startsWith('/auth/v1/admin/users/')) return json({});
      if (url.hostname === 'api.revenuecat.com') {
        if (revenueCat.status) return json({ message: 'busy' }, revenueCat.status);
        const id = decodeURIComponent(url.pathname.split('/').pop() ?? '');
        return json({ subscriber: { entitlements: revenueCat.entitlements[id] ?? {} } });
      }
      if (raw === 'https://exp.host/--/api/v2/push/send') return json({ data: [expoTicket] });
      const rpc = /^\/rest\/v1\/rpc\/(\w+)$/.exec(url.pathname)?.[1];
      if (rpc) {
        const answer = rpcAnswers[rpc] ?? { body: null };
        return json(answer.body, answer.status ?? 200);
      }
      if (url.pathname === '/rest/v1/everus_members') {
        if (method === 'PATCH') {
          const member = members.find((m) => m.member_id === param(url, 'member_id') && m.push_token === param(url, 'push_token'));
          if (member) member.push_token = null;
          return json(member ? [member] : []);
        }
        const userId = param(url, 'user_id');
        const negate = url.searchParams.get('user_id')?.startsWith('neq.');
        const coupleId = param(url, 'couple_id');
        return json(members.filter((m) => (negate ? m.user_id !== userId : m.user_id === userId) && (!coupleId || m.couple_id === coupleId)));
      }
      if (url.pathname === '/rest/v1/everus_couples') {
        if (method === 'PATCH') {
          couple = { ...couple, ...(JSON.parse(String(init?.body)) as Partial<CoupleRow>) };
          return json([couple]);
        }
        return json(param(url, 'id') === COUPLE ? [couple] : []);
      }
      if (url.pathname === '/storage/v1/object/list/everus-media') {
        if (storageFails) return json({ message: 'boom' }, 500);
        const { prefix } = JSON.parse(String(init?.body)) as { prefix: string };
        return json(storage[prefix] ?? []);
      }
      if (url.pathname === '/storage/v1/object/everus-media' && method === 'DELETE') return json([]);
      return json({ message: 'unexpected' }, 500);
    });
  });

  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  describe('every action', () => {
    test('without the server settings it says not_configured', async () => {
      delete process.env.SUPABASE_SECRET_KEY;
      expect(await send({ action: 'notify', event: 'pulse' })).toEqual({ status: 503, body: { error: 'not_configured' } });
      expect(calls).toHaveLength(0);
    });

    test('a missing or refused token is not signed in', async () => {
      expect((await send({ action: 'notify', event: 'pulse' }, null)).status).toBe(401);
      tokenUser = null;
      expect(await send({ action: 'share_plan' })).toEqual({ status: 401, body: { error: 'not_signed_in' } });
      expect(await send({ action: 'delete_everything' })).toEqual({ status: 401, body: { error: 'not_signed_in' } });
      expect(calls.some((call) => call.url.includes('/rpc/') || call.url.includes('admin'))).toBe(false);
    });

    test('a broken body, an unknown action or event is a bad request', async () => {
      expect((await send('not json')).status).toBe(400);
      expect((await send({ action: 'drop_tables' })).status).toBe(400);
      expect((await send({ action: 'notify', event: 'answer_text' })).status).toBe(400);
    });

    test('a database refusal keeps its meaning; anything else is unavailable', async () => {
      rpcAnswers.everus_unlink = { status: 400, body: { message: 'not_signed_in', code: 'P0001' } };
      expect(await send({ action: 'unlink' })).toEqual({ status: 401, body: { error: 'not_signed_in' } });
      rpcAnswers.everus_unlink = { status: 500, body: { message: 'connection reset by peer' } };
      expect(await send({ action: 'unlink' })).toEqual({ status: 502, body: { error: 'unavailable' } });
    });
  });

  describe('notify', () => {
    test('pushes to the partner, warmly and without content, with the link', async () => {
      const result = await send({ action: 'notify', event: 'memory', url: '/memory/m1' });
      expect(result).toEqual({ status: 200, body: { sent: true } });
      const [push] = pushes();
      const message = (push.body as { to: string; title: string; body: string; data: Record<string, string> }[])[0];
      expect(message.to).toBe(BOB_PUSH);
      expect(message.title).toBe('Alice added a memory');
      expect(message.data).toEqual({ url: '/memory/m1', event: 'memory' });
    });

    test('a heart-lamp push is urgent and expires quickly, so a stale touch never shows up later', async () => {
      await send({ action: 'notify', event: 'lamp' });
      const lamp = (pushes()[0].body as { ttl?: number; priority?: string; data: Record<string, string> }[])[0];
      expect(lamp).toMatchObject({ ttl: 120, priority: 'high' });
      expect(lamp.data).toEqual({ url: '/lamp', event: 'lamp' });
      await send({ action: 'notify', event: 'memory' });
      const memory = (pushes()[1].body as { ttl?: number; priority?: string }[])[0];
      expect(memory.ttl).toBeUndefined();
      expect(memory.priority).toBeUndefined();
    });

    test('a heart always says "<Name> is thinking of you.", and an older build\'s phrase choice is ignored', async () => {
      await send({ action: 'notify', event: 'pulse', url: '/lamp', variant: 2 });
      const heart = (pushes()[0].body as { title: string; body: string; data: Record<string, string> }[])[0];
      expect(heart).toMatchObject({ title: 'Alice is thinking of you.', body: 'Open EverUs to send one back.', data: { url: '/lamp', event: 'pulse' } });
      jest.spyOn(Date, 'now').mockReturnValue(Date.now() + HOUR);
      await send({ action: 'notify', event: 'pulse', variant: 'DROP TABLE' });
      expect((pushes()[1].body as { title: string }[])[0].title).toBe('Alice is thinking of you.');
    });

    test('hearts are sent one at a time: a second inside ten minutes is held back, then allowed', async () => {
      expect((await send({ action: 'notify', event: 'pulse' })).body).toEqual({ sent: true });
      const start = Date.now();
      jest.spyOn(Date, 'now').mockReturnValue(start + 9 * 60_000);
      expect((await send({ action: 'notify', event: 'pulse' })).body).toEqual({ sent: false, throttled: true });
      // The older build's lamp event counts in the same breath.
      expect((await send({ action: 'notify', event: 'lamp' })).body).toEqual({ sent: true });
      jest.spyOn(Date, 'now').mockReturnValue(start + 10 * 60_000 + 1);
      expect((await send({ action: 'notify', event: 'pulse' })).body).toEqual({ sent: true });
      expect(pushes()).toHaveLength(3);
    });

    test('a link outside the app is replaced by the event default', async () => {
      await send({ action: 'notify', event: 'answered', url: 'https://evil.example' });
      const message = (pushes()[0].body as { data: Record<string, string> }[])[0];
      expect(message.data.url).toBe('/connect/question');
    });

    test('one push per event type per hour per sender', async () => {
      expect((await send({ action: 'notify', event: 'pulse' })).body).toEqual({ sent: true });
      expect((await send({ action: 'notify', event: 'pulse' })).body).toEqual({ sent: false, throttled: true });
      expect((await send({ action: 'notify', event: 'note' })).body).toEqual({ sent: true });
      expect(pushes()).toHaveLength(2);
      const now = Date.now();
      jest.spyOn(Date, 'now').mockReturnValue(now + HOUR + 1);
      expect((await send({ action: 'notify', event: 'pulse' })).body).toEqual({ sent: true });
    });

    test('an event the partner switched off is not sent, and the answer does not say why', async () => {
      members[1].push_token = `${BOB_PUSH}|off=pulse,plans`;
      expect((await send({ action: 'notify', event: 'pulse' })).body).toEqual({ sent: false });
      expect((await send({ action: 'notify', event: 'note' })).body).toEqual({ sent: true });
      expect(pushes()).toHaveLength(1);
    });

    test('a partner with no token, or no partner yet, gets nothing', async () => {
      members[1].push_token = null;
      expect((await send({ action: 'notify', event: 'pulse' })).body).toEqual({ sent: false });
      members = [members[0]];
      expect((await send({ action: 'notify', event: 'note' })).body).toEqual({ sent: false });
      expect(pushes()).toHaveLength(0);
    });

    test('a caller in no couple is not linked', async () => {
      members = [];
      expect(await send({ action: 'notify', event: 'pulse' })).toEqual({ status: 409, body: { error: 'not_linked' } });
    });

    test("a token Expo says is gone is forgotten, and a failed push doesn't hold the hour", async () => {
      expoTicket = { status: 'error', details: { error: 'DeviceNotRegistered' } };
      expect((await send({ action: 'notify', event: 'pulse' })).body).toEqual({ sent: false });
      expect(members[1].push_token).toBeNull();
      members[1].push_token = BOB_PUSH;
      expoTicket = { status: 'ok' };
      expect((await send({ action: 'notify', event: 'pulse' })).body).toEqual({ sent: true });
    });
  });

  describe('share_plan', () => {
    const future = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

    test('needs the RevenueCat key', async () => {
      delete process.env.REVENUECAT_SECRET_KEY;
      expect(await send({ action: 'share_plan' })).toEqual({ status: 503, body: { error: 'not_configured' } });
    });

    test("writes the caller's Plus on the couple, asking RevenueCat about the caller's own user id", async () => {
      const until = future(30);
      revenueCat.entitlements[ALICE] = { everus_pro: { expires_date: until } };
      const result = await send({ action: 'share_plan' });
      // One entitlement, everus_pro, switches on both internal flags.
      expect(result).toEqual({ status: 200, body: { plusUntil: until, aiUntil: until, payer: 'me' } });
      expect(couple).toEqual({ plus_until: until, ai_until: until, payer_user: ALICE });
      const rc = calls.find((call) => call.url.startsWith('https://api.revenuecat.com'));
      expect(rc?.url).toBe(`https://api.revenuecat.com/v1/subscribers/${ALICE}`);
      expect(rc?.headers.authorization).toBe('Bearer rc_secret_test');
    });

    test('AI includes Plus; a lifetime entitlement is stored far ahead', async () => {
      revenueCat.entitlements[ALICE] = { everus_pro: { expires_date: null } };
      const result = await send({ action: 'share_plan' });
      expect(result.body).toEqual({ plusUntil: '9999-12-31T23:59:59.000Z', aiUntil: '9999-12-31T23:59:59.000Z', payer: 'me' });
    });

    test('a lapsed payer clears the plan; a partner who never paid changes nothing', async () => {
      couple = { plus_until: future(-1), ai_until: null, payer_user: ALICE };
      expect((await send({ action: 'share_plan' })).body).toEqual({ plusUntil: null, aiUntil: null, payer: null });
      couple = { plus_until: future(20), ai_until: null, payer_user: BOB };
      const before = patches().length;
      expect((await send({ action: 'share_plan' })).body).toEqual({ plusUntil: couple.plus_until, aiUntil: null, payer: 'partner' });
      expect(patches()).toHaveLength(before);
    });

    test("RevenueCat not answering writes nothing (never guessed)", async () => {
      couple = { plus_until: future(10), ai_until: null, payer_user: ALICE };
      revenueCat.status = 500;
      expect(await send({ action: 'share_plan' })).toEqual({ status: 502, body: { error: 'unavailable' } });
      expect(patches()).toHaveLength(0);
    });

    test('a caller in no couple is not linked', async () => {
      members = [];
      expect((await send({ action: 'share_plan' })).status).toBe(409);
    });

    test('the V2 API reads the entitlement ids it was given', async () => {
      process.env.REVENUECAT_PROJECT_ID = '6eca8929';
      process.env.REVENUECAT_PRO_ENTITLEMENT_ID = 'entlPRO';
      const at = Date.now() + 5 * 86_400_000;
      (global.fetch as jest.Mock<typeof fetch>).mockImplementationOnce(async () => json({ id: ALICE }));
      (global.fetch as jest.Mock<typeof fetch>).mockImplementationOnce(async () => json([members[0]]));
      (global.fetch as jest.Mock<typeof fetch>).mockImplementationOnce(async (input) => {
        expect(String(input)).toBe(`https://api.revenuecat.com/v2/projects/proj6eca8929/customers/${ALICE}/active_entitlements`);
        return json({ items: [{ entitlement_id: 'entlPRO', expires_at: at }] });
      });
      const result = await send({ action: 'share_plan' });
      expect(result.body).toEqual({ plusUntil: new Date(at).toISOString(), aiUntil: new Date(at).toISOString(), payer: 'me' });
    });
  });

  describe('unlink and delete everything', () => {
    beforeEach(() => {
      storage[COUPLE] = [
        { name: 'memory_media', id: null },
        { name: 'cover.jpg', id: 'f1' },
      ];
      storage[`${COUPLE}/memory_media`] = [{ name: 'm1-uri.jpg', id: 'f2' }];
    });
    const deleted = () => calls.filter((call) => call.url.endsWith('/storage/v1/object/everus-media') && call.method === 'DELETE').flatMap((call) => (call.body as { prefixes: string[] }).prefixes);

    test('unlink runs as the caller, then removes every file under the couple', async () => {
      rpcAnswers.everus_unlink = { body: { ok: true, couple_id: COUPLE } };
      expect(await send({ action: 'unlink' })).toEqual({ status: 200, body: { coupleId: COUPLE, mediaRemoved: true } });
      const rpc = calls.find((call) => call.url.endsWith('/rpc/everus_unlink'));
      expect(rpc?.headers.authorization).toBe(`Bearer ${TOKEN}`);
      expect(rpc?.headers.apikey).toBe('sb_publishable_test');
      expect(deleted().sort()).toEqual([`${COUPLE}/cover.jpg`, `${COUPLE}/memory_media/m1-uri.jpg`]);
    });

    test('unlink with no couple touches no files', async () => {
      rpcAnswers.everus_unlink = { body: { ok: true, couple_id: null } };
      expect((await send({ action: 'unlink' })).body).toEqual({ coupleId: null, mediaRemoved: true });
      expect(calls.some((call) => call.url.includes('/storage/'))).toBe(false);
    });

    test("a Storage failure doesn't fail the unlink (the rows are gone), and says so", async () => {
      rpcAnswers.everus_unlink = { body: { ok: true, couple_id: COUPLE } };
      storageFails = true;
      expect(await send({ action: 'unlink' })).toEqual({ status: 200, body: { coupleId: COUPLE, mediaRemoved: false } });
    });

    test('delete everything: the data as the caller, the files, then the identity', async () => {
      rpcAnswers.everus_delete_me = { body: { ok: true, couple_id: COUPLE } };
      expect(await send({ action: 'delete_everything' })).toEqual({ status: 200, body: { mediaRemoved: true } });
      const order = calls.map((call) => new URL(call.url).pathname).filter((path) => path.includes('everus_delete_me') || path.includes('/storage/') || path.includes('/admin/'));
      expect(order[0]).toBe('/rest/v1/rpc/everus_delete_me');
      expect(order[order.length - 1]).toBe(`/auth/v1/admin/users/${ALICE}`);
      expect(deleted()).toHaveLength(2);
      const admin = calls.find((call) => call.url.includes('/admin/'));
      expect(admin?.method).toBe('DELETE');
      expect(admin?.headers.authorization).toBe('Bearer sb_secret_test');
    });

    test('delete everything for a phone in no couple still deletes the identity', async () => {
      rpcAnswers.everus_delete_me = { body: { ok: true, couple_id: null } };
      expect((await send({ action: 'delete_everything' })).status).toBe(200);
      expect(calls.some((call) => call.url.includes('/storage/'))).toBe(false);
      expect(calls.some((call) => call.url.endsWith(`/auth/v1/admin/users/${ALICE}`))).toBe(true);
    });
  });
});

describe('nextCouplePlan', () => {
  const now = Date.parse('2026-11-22T00:00:00Z');
  const empty = { plus_until: null, ai_until: null, payer_user: null };

  test('an active caller becomes the payer', () => {
    expect(nextCouplePlan(empty, ALICE, { plus: '2026-12-22T00:00:00.000Z', ai: null }, now)).toEqual({ plus_until: '2026-12-22T00:00:00.000Z', ai_until: null, payer_user: ALICE });
  });

  test("the partner's longer plan stands; a longer one of the caller replaces it", () => {
    const partner = { plus_until: '2027-06-01T00:00:00.000Z', ai_until: null, payer_user: BOB };
    expect(nextCouplePlan(partner, ALICE, { plus: '2026-12-22T00:00:00.000Z', ai: null }, now)).toBeNull();
    expect(nextCouplePlan(partner, ALICE, { plus: '2027-12-01T00:00:00.000Z', ai: '2027-12-01T00:00:00.000Z' }, now)?.payer_user).toBe(ALICE);
  });

  test('nothing to write when nothing changed', () => {
    const mine = { plus_until: '2026-12-22T00:00:00.000Z', ai_until: null, payer_user: ALICE };
    expect(nextCouplePlan(mine, ALICE, { plus: '2026-12-22T00:00:00.000Z', ai: null }, now)).toBeNull();
  });
});
