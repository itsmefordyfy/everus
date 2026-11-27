import type { RealtimeChannel } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

/**
 * Live nudges between the two phones. Clients can't read `everus_records` (no table access), so Realtime
 * Postgres changes can't be used: each phone joins a **Broadcast** channel `everus:<couple_id>` and,
 * after a push the server took, says `changed`. The other phone then syncs, and the sync reads only what
 * it may see, so a nudge carries no data (just who sent it). Missing a nudge costs nothing: the minute's
 * backstop sync catches up.
 */

export const CHANGED_EVENT = 'changed';

export const coupleTopic = (coupleId: string) => `everus:${coupleId}`;

/** Whether a broadcast is the partner's nudge (not this phone's own, not something else). */
export function isPartnerNudge(payload: unknown, me: string): boolean {
  if (typeof payload !== 'object' || payload === null) return false;
  const from = (payload as { from?: unknown }).from;
  return typeof from === 'string' && from !== me;
}

export type RealtimeStatus = 'subscribed' | 'error' | 'closed';

export type CoupleChannel = {
  /** Tells the partner's phone this one pushed. Best effort. */
  notify: () => void;
  stop: () => Promise<void>;
};

const NOOP: CoupleChannel = { notify: () => undefined, stop: async () => undefined };

let closing: Promise<unknown> = Promise.resolve();

/**
 * Joins the couple's channel. The topic is fixed (both phones must meet on it), and the client hands
 * back a channel still being removed for the same topic, so a new subscription waits for the last one
 * to be gone.
 */
export function joinCoupleChannel(coupleId: string, options: { me: string; onPartnerChanged: () => void; onStatus?: (status: RealtimeStatus, error?: Error) => void }): CoupleChannel {
  if (!supabase) return NOOP;
  const client = supabase;
  let channel: RealtimeChannel | null = null;
  let subscribed = false;
  let stopped = false;

  const ready = closing.then(() => {
    if (stopped) return;
    channel = client.channel(coupleTopic(coupleId), { config: { broadcast: { self: false, ack: false } } });
    channel.on('broadcast', { event: CHANGED_EVENT }, (message: { payload?: unknown }) => {
      if (isPartnerNudge(message.payload, options.me)) options.onPartnerChanged();
    });
    channel.subscribe((status, error) => {
      subscribed = status === 'SUBSCRIBED';
      if (status === 'SUBSCRIBED') options.onStatus?.('subscribed');
      else if (status === 'CLOSED') options.onStatus?.('closed');
      else options.onStatus?.('error', error);
    });
  });

  return {
    notify: () => {
      const current = channel;
      if (!current) return;
      const payload = { from: options.me };
      const sent = subscribed ? current.send({ type: 'broadcast', event: CHANGED_EVENT, payload }) : current.httpSend(CHANGED_EVENT, payload);
      void Promise.resolve(sent).catch(() => undefined);
    },
    stop: async () => {
      stopped = true;
      await ready;
      const current = channel;
      channel = null;
      if (!current) return;
      closing = client.removeChannel(current).catch(() => undefined);
      await closing;
    },
  };
}
