import { usePartnerName } from '../hooks/use-partner-name';
import { useCustomer, useSubscriptionStatus } from '../hooks/use-plan';
import { dayOf, describeEntitlement } from '../lib/describe';
import { SUBSCRIPTION_STRINGS as S } from '../strings';
import { ProCard, UpgradeCard } from './upgrade-card';

/**
 * The plan at the top of Settings, as Ulamin's (owner's request, 2026-11-24): the upgrade card on Free, and the EverUs
 * Pro card (plan status, Manage subscription) with a plan. The card is the only place Settings sells or manages.
 */
export function SettingsPlan() {
  const status = useSubscriptionStatus();
  const { info } = useCustomer();
  const partnerName = usePartnerName() ?? S.partnerFallback;
  if (status.kind === 'free') return <UpgradeCard />;
  const mine = status.payer === 'me' ? (info?.ai ?? info?.plus ?? null) : null;
  const line = mine ? describeEntitlement(mine) : [S.status.paidByPartner(partnerName), status.until ? S.usRow.ends(dayOf(status.until)) : null].filter(Boolean).join(' · ');
  return <ProCard status={line} />;
}
