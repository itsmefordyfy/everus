import { PUSH_THROTTLE_MS } from './events';

/** Whether a push may go now, given when the last one of the same kind went (null: never). */
export function mayPush(lastAt: number | null, now: number, windowMs: number = PUSH_THROTTLE_MS): boolean {
  if (lastAt === null || !Number.isFinite(lastAt)) return true;
  // A clock moved backwards (lastAt in the future) shouldn't silence the event for hours.
  if (lastAt > now) return true;
  return now - lastAt >= windowMs;
}

/**
 * The server's copy of the rule: an in-memory map per server instance (EAS Hosting may run several, so it is
 * a second line behind the phone's own throttle, not a guarantee). Bounded, so it can't grow without end.
 */
export class PushThrottle {
  private readonly last = new Map<string, number>();

  constructor(
    private readonly windowMs: number = PUSH_THROTTLE_MS,
    private readonly maxKeys = 10_000,
  ) {}

  /** True and remembered when `key` may push now; false while its window is still open. */
  take(key: string, now: number, windowMs: number = this.windowMs): boolean {
    if (!mayPush(this.last.get(key) ?? null, now, windowMs)) return false;
    if (this.last.size >= this.maxKeys) this.prune(now);
    this.last.set(key, now);
    return true;
  }

  /** Forgets a key (a push that was refused or failed shouldn't block the next try). */
  release(key: string): void {
    this.last.delete(key);
  }

  private prune(now: number): void {
    for (const [key, at] of this.last) if (now - at >= this.windowMs) this.last.delete(key);
    if (this.last.size >= this.maxKeys) this.last.clear();
  }
}
