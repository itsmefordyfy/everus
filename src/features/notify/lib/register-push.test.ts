import { describe, expect, test } from '@jest/globals';

import { registerPush, type RegisterPushDeps } from './register-push';

const TOKEN = 'ExponentPushToken[phonephone1234]';
const ALL_ON = { answers: true, notes: true, pulse: true, memories: true, plans: true };
const LINKED = { linked: true, coupleId: 'c1', prefs: ALL_ON };

function fakes(overrides: Partial<RegisterPushDeps> = {}) {
  const saved: (string | null)[] = [];
  let last: string | null = null;
  let clock = 1_000_000;
  const deps: RegisterPushDeps = {
    allowed: async () => true,
    projectId: () => 'project-1',
    expoToken: async () => TOKEN,
    userId: async () => 'user-1',
    save: async (value) => {
      saved.push(value);
    },
    readLast: () => last,
    writeLast: (value) => {
      last = value;
    },
    now: () => clock,
    ...overrides,
  };
  return { deps, saved, tick: (ms: number) => (clock += ms) };
}

describe('registerPush', () => {
  test('a linked phone with notifications allowed registers its token once', async () => {
    const { deps, saved } = fakes();
    expect(await registerPush(LINKED, deps)).toBe('registered');
    expect(await registerPush(LINKED, deps)).toBe('unchanged');
    expect(saved).toEqual([TOKEN]);
  });

  test('switching an event off registers again with it', async () => {
    const { deps, saved } = fakes();
    await registerPush(LINKED, deps);
    await registerPush({ ...LINKED, prefs: { ...ALL_ON, pulse: false } }, deps);
    expect(saved).toEqual([TOKEN, `${TOKEN}|off=pulse`]);
  });

  test('notifications turned off, or every event off, clear the token', async () => {
    const { deps, saved } = fakes();
    await registerPush(LINKED, deps);
    deps.allowed = async () => false;
    expect(await registerPush(LINKED, deps)).toBe('cleared');
    expect(saved).toEqual([TOKEN, null]);
    deps.allowed = async () => true;
    // Already cleared: nothing new to send.
    expect(await registerPush({ ...LINKED, prefs: { answers: false, notes: false, pulse: false, memories: false, plans: false } }, deps)).toBe('unchanged');
    expect(await registerPush(LINKED, deps)).toBe('registered');
    expect(await registerPush({ ...LINKED, prefs: { answers: false, notes: false, pulse: false, memories: false, plans: false } }, deps)).toBe('cleared');
    expect(saved).toEqual([TOKEN, null, TOKEN, null]);
  });

  test('solo, or with no identity, nothing is sent', async () => {
    const { deps, saved } = fakes();
    expect(await registerPush({ ...LINKED, linked: false }, deps)).toBe('skipped');
    deps.userId = async () => null;
    expect(await registerPush(LINKED, deps)).toBe('skipped');
    expect(saved).toEqual([]);
  });

  test('without an EAS project id it quietly does nothing', async () => {
    const { deps, saved } = fakes({ projectId: () => null });
    expect(await registerPush(LINKED, deps)).toBe('unavailable');
    expect(saved).toEqual([]);
  });

  test('a new couple, or a day later, registers again', async () => {
    const { deps, saved, tick } = fakes();
    await registerPush(LINKED, deps);
    await registerPush({ ...LINKED, coupleId: 'c2' }, deps);
    tick(86_400_000);
    await registerPush({ ...LINKED, coupleId: 'c2' }, deps);
    expect(saved).toHaveLength(3);
  });

  test('a failure is reported, not thrown, and retried next time', async () => {
    const { deps, saved } = fakes({ save: async () => Promise.reject(new Error('offline')) });
    expect(await registerPush(LINKED, deps)).toBe('unavailable');
    deps.save = async (value) => {
      saved.push(value);
    };
    expect(await registerPush(LINKED, deps)).toBe('registered');
  });
});
