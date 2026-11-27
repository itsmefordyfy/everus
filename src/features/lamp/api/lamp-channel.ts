import type { RealtimeChannel } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

import { LAMP_EVENT, readLampSignal, type LampKind, type LampSignal, type LampState } from '../lib/lamp';

/**
 * The two lamps' line to each other: a Broadcast channel `everus-lamp:<couple_id>` joined only while the lamp screen is
 * open, with Presence on it so each phone knows whether the other has its lamp open right now (if so the glow is
 * felt live; if not, the partner is pushed once). It carries nothing but "touching / not touching", never data, like the
 * sync channel in `features/couple/sync/realtime.ts`, which it copies in shape (a channel still closing for the same topic is
 * waited for).
 */
export const lampTopic = (coupleId: string) => `everus-lamp:${coupleId}`;

export type LampChannel = {
  /** Tells the partner's phone this one's touch state. Best effort. */
  send: (state: LampState, kind: LampKind) => void;
  stop: () => Promise<void>;
};

export type LampChannelOptions = {
  me: string;
  onSignal: (signal: LampSignal) => void;
  /** Whether the partner has the lamp screen open (Presence), and whether this phone is connected to the channel at all. */
  onPresence: (partnerHere: boolean) => void;
  onConnected: (connected: boolean) => void;
};

const NOOP: LampChannel = { send: () => undefined, stop: async () => undefined };

let closing: Promise<unknown> = Promise.resolve();

export function joinLampChannel(coupleId: string, options: LampChannelOptions): LampChannel {
  if (!supabase) return NOOP;
  const client = supabase;
  let channel: RealtimeChannel | null = null;
  let subscribed = false;
  let stopped = false;

  const ready = closing.then(() => {
    if (stopped) return;
    const joined = client.channel(lampTopic(coupleId), { config: { broadcast: { self: false, ack: false }, presence: { key: options.me } } });
    channel = joined;
    joined.on('broadcast', { event: LAMP_EVENT }, (message: { payload?: unknown }) => {
      const signal = readLampSignal(message.payload, options.me);
      if (signal) options.onSignal(signal);
    });
    joined.on('presence', { event: 'sync' }, () => {
      options.onPresence(Object.keys(joined.presenceState()).some((key) => key !== options.me));
    });
    joined.subscribe((status) => {
      subscribed = status === 'SUBSCRIBED';
      options.onConnected(subscribed);
      if (subscribed) void joined.track({ here: true }).catch(() => undefined);
      else options.onPresence(false);
    });
  });

  return {
    send: (state, kind) => {
      const current = channel;
      if (!current || !subscribed) return;
      void Promise.resolve(current.send({ type: 'broadcast', event: LAMP_EVENT, payload: { from: options.me, state, kind } })).catch(() => undefined);
    },
    stop: async () => {
      stopped = true;
      await ready;
      const current = channel;
      channel = null;
      subscribed = false;
      if (!current) return;
      closing = client.removeChannel(current).catch(() => undefined);
      await closing;
    },
  };
}
