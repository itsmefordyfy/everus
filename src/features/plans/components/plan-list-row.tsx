import { ListRow } from '@/components/ui/list-row';
import { Badge } from '@/components/ui/badge';
import { PrivateBadge } from '@/components/ui/private-badge';
import { isPrivate } from '@/lib/sharing';
import { Icon } from '@/components/ui/icon';
import type { PlanRow } from '@/db/schema';

import { formatMoney } from '../lib/money';
import { phoneCurrency } from '../lib/phone-currency';
import { summarizeVotes, type PlanVotes } from '../lib/votes';
import { PLANS_STRINGS } from '../strings';
import { clockWords, dayWords, KIND_ICONS, STATUS_TONES } from './plan-look';

const S = PLANS_STRINGS;

/** The line under a plan's name: its date, or its price, place or first note line. */
export function planSubtitle(plan: PlanRow, now: Date): string | undefined {
  const money = plan.budget_cents ? formatMoney(plan.budget_cents, plan.currency ?? phoneCurrency()) : null;
  const date = plan.planned_for ? (plan.kind === 'goal' ? dayWords(plan.planned_for, now, S.card) : `${dayWords(plan.planned_for, now, S.card)} · ${clockWords(plan.planned_for)}`) : null;
  const first = plan.notes?.split('\n')[0]?.trim() || null;
  const parts = plan.kind === 'wishlist' ? [money, first] : [date, plan.place_name, date ? null : first, money];
  const line = parts.filter(Boolean).join(' · ');
  return line || undefined;
}

export type PlanListRowProps = {
  plan: PlanRow;
  votes: PlanVotes;
  onPress: () => void;
};

/** One plan in a collection: its kind's icon, name, the useful line under it, its status, and a heart when you both love it. */
export function PlanListRow({ plan, votes, onPress }: PlanListRowProps) {
  const tone = STATUS_TONES[plan.status];
  const bothLove = summarizeVotes(votes) === 'bothLove';
  const subtitle = planSubtitle(plan, new Date());
  return (
    <ListRow
      icon={KIND_ICONS[plan.kind]}
      iconColor={plan.status === 'done' ? 'statusOk' : 'primary'}
      iconBackground={plan.status === 'done' ? 'statusOkSoft' : 'primarySoft'}
      title={plan.title}
      subtitle={subtitle}
      accessibilityLabel={[plan.title, S.statuses[plan.status], subtitle, bothLove ? S.voteSummary('bothLove', null) : null].filter(Boolean).join(', ')}
      trailing={
        <>
          {isPrivate(plan) && <PrivateBadge compact />}
          {bothLove && <Icon name="heart" size={16} color="primary" filled />}
          {plan.status !== 'idea' && <Badge label={S.statuses[plan.status]} color={tone.color} background={tone.background} />}
        </>
      }
      onPress={onPress}
    />
  );
}
