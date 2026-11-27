import { notifyPartner, type NotifyResult } from '@/features/notify';
import { kvGet, kvSet } from '@/lib/kv';

import { PULSE_KEY, pulseWaitMs } from '../lib/pulse';
import { sendPulse } from './notes';

/**
 * A heart: "Thinking of you", whether it is sent from its button or by touching the heart lamp (owner, 2026-11-24:
 * "they are the same, merge them"). One thing is sent, one at a time: a pulse note the partner finds waiting (and sees in
 * Notifications), and one push, always "<Name> is thinking of you." (owner, 2026-11-25). The same ten-minute rule covers both
 * doors (`PULSE_KEY`), so touching the lamp and tapping the button together are still one heart, not two.
 */
export type HeartResult = { status: 'sent' | 'waiting' | 'failed'; waitMs: number };

export type HeartDeps = {
  readLast: () => string | null;
  writeLast: (at: string) => void;
  sendPulse: (toMember: string | null) => Promise<void>;
  notify: (options: { url: string }) => Promise<NotifyResult>;
  now: () => Date;
};

const defaults = (): HeartDeps => ({
  readLast: () => kvGet(PULSE_KEY),
  writeLast: (at) => kvSet(PULSE_KEY, at),
  sendPulse,
  notify: (options) => notifyPartner('pulse', options),
  now: () => new Date(),
});

/**
 * `waiting`: a heart went less than ten minutes ago, nothing was sent (`waitMs` says how long). `failed`: the note could
 * not be saved, nothing was sent and nothing is used up. `sent`: the note is saved; the push is a courtesy and its outcome
 * doesn't undo the heart (the note reaches the partner by sync anyway, and a retry would only be a second heart).
 */
export async function sendHeart(toMember: string | null, url: string, deps: Partial<HeartDeps> = {}): Promise<HeartResult> {
  const d = { ...defaults(), ...deps };
  const now = d.now();
  const waitMs = pulseWaitMs(d.readLast(), now);
  if (waitMs > 0) return { status: 'waiting', waitMs };
  try {
    await d.sendPulse(toMember);
  } catch {
    return { status: 'failed', waitMs: 0 };
  }
  d.writeLast(now.toISOString());
  // Not waited for: a slow server must not hold up the screen, and `notifyPartner` never throws.
  void d.notify({ url }).catch(() => undefined);
  return { status: 'sent', waitMs: 0 };
}
