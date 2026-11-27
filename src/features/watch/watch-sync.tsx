import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useAnsweredByPartner, useCouple, useMyMemberId } from '@/features/couple';
import { dailyGate } from '@/features/home/lib/summary';
import { notifyPartner } from '@/features/notify';
import { PULSE_KEY, sendNote, sendPulse } from '@/features/notes';
import { usePlan } from '@/features/subscription';
import { onDataChanged } from '@/lib/data-changed';
import { newId } from '@/lib/id';
import { kvGet, kvSet } from '@/lib/kv';
import { createResultLedger } from '@/lib/result-ledger';

import { onWatchCommand, pushSnapshot, watchStatus } from './bridge';
import { buildWatchSnapshot } from './build-snapshot';
import { handleWatchCommand, type CommandContext } from './commands';
import type { WatchResult } from './types';

/** Pushes at this pace while the phone's data changes. */
const DEBOUNCE_MS = 2000;
const LEDGER_KEY = 'watch.ledger';

const ledger = createResultLedger<WatchResult>({ read: () => kvGet(LEDGER_KEY), write: (value) => kvSet(LEDGER_KEY, value) });

/**
 * Whether there is a Watch to send to: a paired one with EverUs installed (or running). Without it nothing is built or pushed,
 * so an iPhone with no Watch, or a build without the Watch app, does none of this work.
 */
function watchIsThere(): boolean {
  const status = watchStatus();
  return !!status?.supported && !!status.paired && (!!status.installed || !!status.reachable);
}

/**
 * Headless component mounted once at the root (never in demo mode, like the other background runners). Keeps the Apple Watch in step
 * (after every local or synced write, on return to the app, when the partner or today's answers change) and runs the commands the
 * Watch sends through the app's own write paths: a pulse and a quick love note. The phone stays the brain: nothing is written
 * from Swift. Does nothing where there is no Watch link.
 */
export function WatchSync() {
  const db = useSQLiteContext();
  const couple = useCouple();
  const me = useMyMemberId();
  const answeredGates = useAnsweredByPartner();
  const linked = couple.status === 'linked';
  // The next visit goes to the Watch only for a couple with Plus (never while the plan is still loading).
  const plan = usePlan();
  const hasPlus = plan.plus && !plan.loading;
  // Sending from the Watch is Pro; a plan still loading never locks it.
  const canSend = hasPlus || plan.loading;
  const partnerId = couple.partner?.memberId ?? null;
  const partnerAnsweredToday = answeredGates.includes(dailyGate(new Date()));

  const pushFull = useRef<() => void>(() => {});
  const context = useRef<CommandContext | null>(null);

  useEffect(() => {
    if (process.env.EXPO_OS !== 'ios' || !watchStatus()?.supported) return;
    context.current = {
      now: Date.now,
      linked: () => linked,
      partnerId: () => partnerId,
      lastPulseAt: () => kvGet(PULSE_KEY),
      recordPulse: (stamp) => kvSet(PULSE_KEY, stamp),
      ledger,
      newId,
      sendPulse,
      sendNote,
      notifyPartner: (event, url) => void notifyPartner(event, url ? { url } : {}),
      pushSnapshot: () => pushFull.current(),
      // An unknown plan (still loading) never locks the Watch.
      plus: () => canSend,
    };
    pushFull.current = () => {
      if (!watchIsThere()) return;
      buildWatchSnapshot(db, { now: new Date(), linked, me, partnerId, partnerAnsweredToday, lastPulseAt: kvGet(PULSE_KEY), plus: hasPlus, canSend })
        .then(pushSnapshot)
        .catch((error: unknown) => console.warn('Watch update failed', error));
    };
  }, [db, linked, me, partnerId, partnerAnsweredToday, hasPlus, canSend]);

  // Commands from the Watch. The context is read when a command arrives, so a newly linked partner is seen.
  useEffect(
    () =>
      onWatchCommand(async (command) => {
        const current = context.current;
        return current ? handleWatchCommand(current, command) : { ok: false, reason: 'failed' };
      }),
    [],
  );

  // State to the Watch when something changed.
  useEffect(() => {
    if (process.env.EXPO_OS !== 'ios' || !watchStatus()?.supported) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = (delay: number) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => pushFull.current(), delay);
    };
    refresh(DEBOUNCE_MS);
    const stopListening = onDataChanged(() => refresh(DEBOUNCE_MS));
    const appState = AppState.addEventListener('change', (state) => state === 'active' && refresh(0));
    return () => {
      stopListening();
      appState.remove();
      if (timer) clearTimeout(timer);
    };
  }, [db, linked, me, partnerId, partnerAnsweredToday, hasPlus, canSend]);

  return null;
}
