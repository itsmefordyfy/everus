import { useCouple } from '@/features/couple';
import { useLatestPulse, useNow } from '@/features/notes';
import { FELT_KEY, heartWaiting } from '@/lib/heart';
import { kvGet } from '@/lib/kv';
import { useAppSelector } from '@/store/hooks';
import { selectDemo } from '@/store/settings-slice';


/**
 * Whether a heart from the partner is waiting to be felt (sent in the last half hour, not played yet): the lamp buttons
 * on Home and in Connect glow while it is, so the lamp is a doorway and not only a screen. Never in demo mode.
 */
export function useHeartWaiting(): boolean {
  const couple = useCouple();
  const demo = useAppSelector(selectDemo);
  const latest = useLatestPulse();
  const now = useNow(10_000);
  if (demo || couple.status !== 'linked' || !latest) return false;
  return heartWaiting({ id: latest.id, deliveredAt: latest.deliveredAt }, kvGet(FELT_KEY), now.getTime());
}
