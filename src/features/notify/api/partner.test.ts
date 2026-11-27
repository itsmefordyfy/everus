import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockCouple = {
  state: { status: 'linked' } as { status: string } | null,
  unlink: jest.fn(async (_deps?: unknown) => undefined),
  deleteEverything: jest.fn(async (_deps?: unknown) => undefined),
  refreshCoupleState: jest.fn(async () => null),
};

jest.mock('@/features/couple', () => ({
  readCoupleState: () => mockCouple.state,
  unlink: (deps?: unknown) => mockCouple.unlink(deps),
  deleteEverything: (deps?: unknown) => mockCouple.deleteEverything(deps),
  refreshCoupleState: () => mockCouple.refreshCoupleState(),
}));
jest.mock('@/lib/supabase', () => ({ restoreSession: async () => null }));

// Imported after the mocks.
// eslint-disable-next-line import/first
import { CoupleRouteError } from './couple-route';
// eslint-disable-next-line import/first
import { deleteEverythingOnServer, notifyPartner, sharePlan, unlinkOnServer } from './partner';

type Sent = { url: string; body: Record<string, unknown>; authorization: string };

function route(answer: { status?: number; body: unknown } | Error) {
  const sent: Sent[] = [];
  const fetchFake = jest.fn(async (url: string, init: { headers: Record<string, string>; body: string }) => {
    sent.push({ url, body: JSON.parse(init.body) as Record<string, unknown>, authorization: init.headers.authorization });
    if (answer instanceof Error) throw answer;
    const status = answer.status ?? 200;
    return { ok: status < 400, status, json: async () => answer.body };
  });
  return { sent, deps: { fetch: fetchFake, accessToken: async () => 'token-123', configured: true, endpoint: 'https://everus.example/api/couple' } };
}


beforeEach(() => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  mockCouple.state = { status: 'linked' };
  mockCouple.unlink.mockClear();
  mockCouple.deleteEverything.mockClear();
});

describe('notifyPartner', () => {
  test('sends the event with the bearer token', async () => {
    const { sent, deps } = route({ body: { sent: true } });
    expect(await notifyPartner('pulse', {}, { ...deps, now: () => 1000 })).toBe('sent');
    expect(sent[0]).toEqual({ url: 'https://everus.example/api/couple', body: { event: 'pulse', action: 'notify' }, authorization: 'Bearer token-123' });
  });

  test('every send notifies; only an accidental double send within seconds is swallowed', async () => {
    const { sent, deps } = route({ body: { sent: true } });
    await notifyPartner('memory', { url: '/memory/m1' }, { ...deps, now: () => 1000 });
    expect(await notifyPartner('memory', {}, { ...deps, now: () => 1000 + 1000 })).toBe('throttled');
    expect(await notifyPartner('note', {}, { ...deps, now: () => 2000 })).toBe('sent');
    // A second love note a minute later is a new thing to tell the partner about.
    expect(await notifyPartner('memory', {}, { ...deps, now: () => 1000 + 60_000 })).toBe('sent');
    expect(sent.map((s) => s.body.event)).toEqual(['memory', 'note', 'memory']);
    expect(sent[0].body.url).toBe('/memory/m1');
  });

  test('a solo phone sends nothing', async () => {
    mockCouple.state = { status: 'solo' };
    const { sent, deps } = route({ body: { sent: true } });
    expect(await notifyPartner('pulse', {}, deps)).toBe('skipped');
    expect(sent).toHaveLength(0);
  });

  test('never throws; a failure leaves the hour free for a retry', async () => {
    const offline = route(new TypeError('Network request failed'));
    expect(await notifyPartner('pulse', {}, { ...offline.deps, now: () => 1000 })).toBe('failed');
    const online = route({ body: { sent: false } });
    expect(await notifyPartner('pulse', {}, { ...online.deps, now: () => 2000 })).toBe('not_sent');
  });
});

describe('sharePlan', () => {
  test("returns the couple's plan and reads the couple's state again", async () => {
    const { deps } = route({ body: { plusUntil: '2026-12-22T00:00:00.000Z', aiUntil: null, payer: 'me' } });
    expect(await sharePlan(deps)).toEqual({ plusUntil: '2026-12-22T00:00:00.000Z', aiUntil: null, payer: 'me' });
    expect(mockCouple.refreshCoupleState).toHaveBeenCalled();
  });

  test("the server's refusal becomes a coded error", async () => {
    const { deps } = route({ status: 409, body: { error: 'not_linked' } });
    await expect(sharePlan(deps)).rejects.toEqual(new CoupleRouteError('not_linked'));
    const missing = route({ status: 404, body: null });
    await expect(sharePlan(missing.deps)).rejects.toMatchObject({ code: 'not_configured' });
    await expect(sharePlan({ ...missing.deps, configured: false })).rejects.toMatchObject({ code: 'not_configured' });
  });
});

describe('unlink and delete everything', () => {
  test('after the server did its part, only the local part runs (no second server call)', async () => {
    const { deps } = route({ body: { mediaRemoved: true } });
    expect(await deleteEverythingOnServer(deps)).toEqual({ complete: true });
    const local = mockCouple.deleteEverything.mock.calls[0][0] as { currentUserId: () => Promise<string | null> };
    expect(await local.currentUserId()).toBeNull();
    expect(await unlinkOnServer(deps)).toEqual({ complete: true });
    expect(mockCouple.unlink).toHaveBeenCalledTimes(1);
  });

  test('without the route, the couple feature does what it can', async () => {
    const { deps } = route({ status: 503, body: { error: 'not_configured' } });
    expect(await deleteEverythingOnServer(deps)).toEqual({ complete: false });
    expect(mockCouple.deleteEverything).toHaveBeenCalledWith(undefined);
  });

  test('offline: it throws and nothing local changes', async () => {
    const { deps } = route(new TypeError('Network request failed'));
    await expect(unlinkOnServer(deps)).rejects.toMatchObject({ code: 'network' });
    await expect(deleteEverythingOnServer(deps)).rejects.toMatchObject({ code: 'network' });
    expect(mockCouple.unlink).not.toHaveBeenCalled();
    expect(mockCouple.deleteEverything).not.toHaveBeenCalled();
  });
});
