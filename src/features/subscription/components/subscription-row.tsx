import { useRouter, type Href } from 'expo-router';

import { ListRow } from '@/components/ui/list-row';
import { formatDate, toISODate } from '@/lib/calendar';

import { useSubscriptionStatus } from '../hooks/use-plan';
import { usePartnerName } from '../hooks/use-partner-name';
import { SUBSCRIPTION_STRINGS as S } from '../strings';

/** The Us tab's Subscription row: the plan's status in one line, opening the paywall (which shows it in full). */
export function SubscriptionRow() {
  const router = useRouter();
  const status = useSubscriptionStatus();
  const partnerName = usePartnerName() ?? S.partnerFallback;
  if (status.kind === 'free') {
    return <ListRow icon="crown" title={S.usRow.free} subtitle={S.usRow.freeSub} onPress={() => router.push('/paywall' as Href)} />;
  }
  const day = status.until ? formatDate(toISODate(new Date(status.until)), { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  const subtitle =
    status.payer === 'partner'
      ? S.usRow.byPartner(partnerName)
      : day
        ? status.willRenew === false
          ? S.usRow.ends(day)
          : S.usRow.renews(day)
        : undefined;
  return <ListRow icon="crown" title={S.tiers[status.tier]} subtitle={subtitle} onPress={() => router.push('/paywall' as Href)} />;
}
