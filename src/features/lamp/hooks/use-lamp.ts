import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useCouple, useMyMemberId } from '@/features/couple';
import { sendHeart, useLatestPulse, usePartner } from '@/features/notes';
import { track } from '@/lib/analytics';
import { FELT_KEY } from '@/lib/heart';
import { kvGet, kvSet } from '@/lib/kv';
import { useAppSelector } from '@/store/hooks';
import { selectDemo } from '@/store/settings-slice';

import { joinLampChannel, type LampChannel } from '../api/lamp-channel';
import { heartWaiting, HOLD_REFRESH_MS, lampMood, partnerTouching, type LampKind, type LampMood, type LampSignal } from '../lib/lamp';
import { startLampHaptics } from '../lib/lamp-haptics';
import { useAppliedLampStyle } from './use-lamp-style';

export type LampView = {
  /** Connected to the partner, so the lamp can reach them. */
  linked: boolean;
  /** The channel is up (otherwise a touch still glows here but can't travel). */
  connected: boolean;
  /** The partner has the lamp open this moment. */
  partnerHere: boolean;
  youTouching: boolean;
  themTouching: boolean;
  mood: LampMood;
  /** When the partner's current, unbroken touch began (null while they aren't touching): the torch lights once it has lasted. */
  themSince: number | null;
  /** A finger went down on the lamp (`hold`), or a glow was sent (`glow`); `release` ends either. */
  press: (kind?: LampKind) => void;
  release: () => void;
};

/**
 * One lamp, both ends. While the screen is open it joins the couple's lamp channel (and leaves when the app goes to the
 * background, as the sync channel does); `press` / `release` send the touch (repeating `hold` while it lasts), the
 * partner's signals light the lamp, and the phone buzzes with the mood. A touch while the partner doesn't have their lamp
 * open sends them **a heart**, the same one as "Thinking of you" (`sendHeart`: a note and one push, one every ten minutes
 * for both doors). Opening the lamp never replays a heart sent earlier: it lights only for a touch happening now (owner,
 * 2026-11-25). Demo mode never connects: a sample couple must not reach a real server.
 */
export function useLamp(): LampView {
  const couple = useCouple();
  const me = useMyMemberId();
  const demo = useAppSelector(selectDemo);
  const coupleId = couple.status === 'linked' && !demo ? couple.coupleId : null;
  const [connected, setConnected] = useState(false);
  const [partnerHere, setPartnerHere] = useState(false);
  const [youTouching, setYouTouching] = useState(false);
  const [themTouching, setThemTouching] = useState(false);
  const [themSince, setThemSince] = useState<number | null>(null);
  const channel = useRef<LampChannel | null>(null);
  const lastSignal = useRef<{ state: LampSignal['state']; at: number } | null>(null);
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const hereRef = useRef(false);
  const partnerId = usePartner().memberId;
  const heart = useLatestPulse();

  useEffect(() => {
    if (!coupleId) return;
    let stopped = false;
    const join = () => {
      channel.current = joinLampChannel(coupleId, {
        me,
        onSignal: (signal) => {
          const now = Date.now();
          const wasTouching = partnerTouching(lastSignal.current, now);
          lastSignal.current = { state: signal.state, at: now };
          const touching = partnerTouching(lastSignal.current, now);
          setThemTouching(touching);
          // A touch's start is kept while it lasts (each `hold` refresh is the same touch); a let-go clears it, so the next
          // tap counts from zero and quick taps never add up to a hold.
          if (!touching) setThemSince(null);
          else if (!wasTouching) setThemSince(now);
        },
        onPresence: (here) => {
          hereRef.current = here;
          setPartnerHere(here);
        },
        onConnected: setConnected,
      });
    };
    const leave = () => {
      // Closing the lamp (or the app leaving the front) while touching lets go for the partner at once, instead of leaving their
      // lamp lit until the touch times out.
      channel.current?.send('up', 'hold');
      void channel.current?.stop();
      channel.current = null;
      lastSignal.current = null;
      setConnected(false);
      setPartnerHere(false);
      setThemTouching(false);
      setThemSince(null);
    };
    join();
    // A signal that never gets its "up" (the partner's app closed, a dropped connection) runs out by itself.
    const expiry = setInterval(() => {
      const touching = partnerTouching(lastSignal.current, Date.now());
      setThemTouching(touching);
      if (!touching) setThemSince(null);
    }, 500);
    const subscription = AppState.addEventListener('change', (state) => {
      if (stopped) return;
      if (state === 'active' && !channel.current) join();
      else if (state !== 'active' && channel.current) leave();
    });
    return () => {
      stopped = true;
      clearInterval(expiry);
      subscription.remove();
      leave();
    };
  }, [coupleId, me]);

  // Opening the lamp marks a heart sent while it was closed as seen, which clears the "heart waiting" glow on the lamp's
  // doorways (Home's lamp button, Connect's card, the widget). The heart is not replayed: the lamp lights only for a touch
  // happening now (owner, 2026-11-25: "do not light up the previous lights").
  const heartId = heart?.id ?? null;
  const heartAt = heart?.deliveredAt ?? null;
  useEffect(() => {
    if (!coupleId || !heartId || !heartAt) return;
    if (heartWaiting({ id: heartId, deliveredAt: heartAt }, kvGet(FELT_KEY), Date.now())) kvSet(FELT_KEY, heartId);
  }, [coupleId, heartId, heartAt]);

  const mood = lampMood(youTouching, themTouching);
  const { rhythm } = useAppliedLampStyle();
  useEffect(() => startLampHaptics(mood, rhythm), [mood, rhythm]);

  const stopHold = () => {
    if (holdTimer.current) clearInterval(holdTimer.current);
    holdTimer.current = null;
  };
  useEffect(() => stopHold, []);

  const press = (kind: LampKind = 'hold') => {
    setYouTouching(true);
    channel.current?.send('down', kind);
    stopHold();
    holdTimer.current = setInterval(() => channel.current?.send('hold', kind), HOLD_REFRESH_MS);
    // Nobody watching their lamp: send them a heart (one at a time: `sendHeart` holds the rest back for ten minutes), whose
    // notification opens the lamp, where it glows for them.
    if (coupleId && !hereRef.current) void sendHeart(partnerId, '/lamp')
        .then((result) => {
          // The same heart as "Thinking of you", so it counts as the same event.
          if (result.status === 'sent') track('pulse_sent');
        })
        .catch(() => undefined);
  };

  const release = () => {
    setYouTouching(false);
    stopHold();
    channel.current?.send('up', 'hold');
  };

  return { linked: couple.status === 'linked', connected, partnerHere, youTouching, themTouching, mood, themSince, press, release };
}
