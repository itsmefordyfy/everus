/**
 * When the couple's sync runs (Pawfetti's scheduler, adapted). Pure (timers only), so `CoupleSync` is
 * thin and this is tested with fake timers.
 *
 *   request()      an action wants a sync now (linking, "sync now", a notification): runs at once,
 *                  even while failures are backed off.
 *   dataChanged()  a write on this phone: debounced (a burst of edits is one run), at most `dataMaxWaitMs`
 *                  after the first.
 *   changed()      the partner's phone said it pushed (realtime broadcast): a short settle, then a run,
 *                  unless failures are being backed off.
 *   setActive()    the app in front or not: nothing runs in the background; coming back runs once.
 *
 * While active, a backstop run every `pollMs` (20 s). One run at a time: anything asked during a run
 * is one more run right after it, never a pile. A failed run (offline, a refusal) makes the next
 * automatic one wait longer each time, up to `maxBackoffMs`; a success ends the wait.
 */

export type SyncReason = 'request' | 'data' | 'live' | 'poll' | 'resume' | 'again';

export type SchedulerOptions = {
  run: (reason: SyncReason) => Promise<void>;
  dataSettleMs?: number;
  dataMaxWaitMs?: number;
  liveSettleMs?: number;
  pollMs?: number;
  backoffMs?: number;
  maxBackoffMs?: number;
  /** Starts in front (the default) or not. */
  active?: boolean;
};

export type SyncScheduler = {
  request: () => void;
  dataChanged: () => void;
  changed: () => void;
  setActive: (active: boolean) => void;
  /** Failed runs in a row. */
  failures: () => number;
  stop: () => void;
};

const FOLLOW_UP_MS = 500;

export function createSyncScheduler(options: SchedulerOptions): SyncScheduler {
  const dataSettleMs = options.dataSettleMs ?? 2000;
  const dataMaxWaitMs = options.dataMaxWaitMs ?? 10_000;
  const liveSettleMs = options.liveSettleMs ?? 1500;
  const pollMs = options.pollMs ?? 20_000;
  const backoffMs = options.backoffMs ?? 5000;
  const maxBackoffMs = options.maxBackoffMs ?? 5 * 60_000;

  let active = options.active ?? true;
  let stopped = false;
  let running = false;
  let again: SyncReason | null = null;
  let failures = 0;
  let blockedUntil = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let timerReason: SyncReason | null = null;
  let timerAt = Infinity;
  let burstStartedAt: number | null = null;
  let poll: ReturnType<typeof setTimeout> | null = null;

  const clearRun = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    timerReason = null;
    timerAt = Infinity;
  };
  const clearPoll = () => {
    if (poll) clearTimeout(poll);
    poll = null;
  };

  const schedulePoll = () => {
    clearPoll();
    if (!active || stopped) return;
    const wait = Math.max(pollMs, blockedUntil - Date.now());
    poll = setTimeout(() => {
      poll = null;
      void run('poll');
    }, wait);
  };

  /** One run at `at`; an earlier one already waiting keeps its time, unless `replace` (a debounce moving on). */
  const scheduleAt = (reason: SyncReason, at: number, replace = false) => {
    if (stopped || !active) return;
    if (timer && !replace && timerAt <= at) return;
    clearRun();
    timerReason = reason;
    timerAt = at;
    timer = setTimeout(() => {
      const why = timerReason ?? reason;
      clearRun();
      void run(why);
    }, Math.max(0, at - Date.now()));
  };

  const run = async (reason: SyncReason) => {
    if (stopped || !active) return;
    if (running) {
      // A change during a run is read right after it; a backstop check isn't a change.
      if (reason !== 'poll') again = again ?? reason;
      return;
    }
    running = true;
    burstStartedAt = null;
    clearRun();
    clearPoll();
    try {
      await options.run(reason);
      failures = 0;
      blockedUntil = 0;
    } catch {
      failures += 1;
      blockedUntil = Date.now() + Math.min(backoffMs * 2 ** (failures - 1), maxBackoffMs);
    } finally {
      running = false;
      if (again) {
        const why = again;
        again = null;
        scheduleAt(why, Math.max(Date.now() + FOLLOW_UP_MS, why === 'request' ? 0 : blockedUntil));
      }
      schedulePoll();
    }
  };

  /** A debounced reason: the settle restarts with each call, up to the burst's longest wait; never before a backoff ends. */
  const debounce = (reason: 'data' | 'live', settleMs: number, respectBackoff: boolean) => {
    if (!active || stopped) return;
    const now = Date.now();
    burstStartedAt ??= now;
    const at = Math.max(Math.min(now + settleMs, burstStartedAt + dataMaxWaitMs), respectBackoff ? blockedUntil : 0);
    const sameWaiting = timer !== null && (timerReason === 'data' || timerReason === 'live');
    scheduleAt(reason, sameWaiting ? at : Math.min(at, timerAt), sameWaiting);
  };

  schedulePoll();

  return {
    request: () => scheduleAt('request', Date.now(), true),
    dataChanged: () => debounce('data', dataSettleMs, false),
    changed: () => debounce('live', liveSettleMs, true),
    setActive: (next) => {
      if (next === active) return;
      active = next;
      if (!active) {
        clearRun();
        clearPoll();
        again = null;
        burstStartedAt = null;
        return;
      }
      scheduleAt('resume', Date.now());
      schedulePoll();
    },
    failures: () => failures,
    stop: () => {
      stopped = true;
      clearRun();
      clearPoll();
      again = null;
    },
  };
}
