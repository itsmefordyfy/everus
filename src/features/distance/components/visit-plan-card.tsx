import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import type { VisitPlanRow } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/calendar';
import { daysBetween } from '@/lib/dates';

import { DISTANCE_STRINGS } from '../strings';
import { choiceFromTraveler, costText, endOf, isCreator, routeText, visitLength } from '../lib/visit-plans';

const S = DISTANCE_STRINGS.planner;

export type VisitPlanCardProps = {
  plan: VisitPlanRow;
  /** This phone's member id, to say who travels from this phone's point of view. */
  me: string;
  partnerName: string;
  today: string;
  /** Past visits are drawn quieter and without a countdown. */
  past?: boolean;
  onPress: () => void;
};

/** One planned visit: its dates, the way (from and to), who travels, the flight notes, the estimated cost, and whether it is booked. */
export function VisitPlanCard({ plan, me, partnerName, today, past = false, onPress }: VisitPlanCardProps) {
  const theme = useTheme();
  const end = endOf(plan);
  const from = formatDate(plan.starts_on, { month: 'short' });
  const to = end === plan.starts_on ? null : formatDate(end, { month: 'short' });
  const dates = S.dates(from, to);
  const route = routeText(plan);
  const traveler = choiceFromTraveler(plan.traveler, isCreator(plan, me));
  const who = traveler === 'me' ? S.travels.me : traveler === 'partner' ? S.travels.partner(partnerName) : S.travels.both;
  const cost = costText(plan);
  const costLine = cost ? [cost, plan.cost_label?.trim()].filter(Boolean).join(' · ') : null;
  const underway = !past && plan.starts_on < today && end >= today;
  const countdown = past ? null : underway ? S.underway : S.inDays(daysBetween(today, plan.starts_on));
  const booked = plan.booked === 1;
  return (
    <Card onPress={onPress} accessibilityLabel={[S.accessibility(dates, route, booked), who, countdown, plan.flight_notes?.trim(), costLine].filter(Boolean).join(', ')} style={past ? styles.past : undefined}>
      <View style={styles.head}>
        <View style={[styles.well, { backgroundColor: theme.primarySoft }]}>
          <Icon name="plane" size={20} color="primary" />
        </View>
        <View style={styles.text}>
          <ThemedText type="cardTitle" numberOfLines={1}>
            {dates}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
            {[route, S.nights(visitLength(plan))].filter(Boolean).join(' · ')}
          </ThemedText>
        </View>
        <Icon name="chevron-right" size={18} color="textTertiary" />
      </View>
      <View style={styles.badges}>
        <Badge label={booked ? S.booked : S.notBooked} color={booked ? 'statusOk' : 'textSecondary'} background={booked ? 'statusOkSoft' : 'backgroundSelected'} icon={booked ? 'circle-check' : 'clock'} />
        {countdown && <Badge label={countdown} color="primaryText" background="primarySoft" />}
      </View>
      <View style={styles.facts}>
        <ThemedText type="secondary" themeColor="textSecondary">
          {who}
        </ThemedText>
        {plan.flight_notes?.trim() ? (
          <ThemedText type="secondary" numberOfLines={2}>
            {`${S.flight}: ${plan.flight_notes.trim()}`}
          </ThemedText>
        ) : null}
        {costLine ? (
          <ThemedText type="secondarySemiBold" selectable tabular>
            {costLine}
          </ThemedText>
        ) : null}
        {plan.note?.trim() ? (
          <ThemedText type="secondary" themeColor="textSecondary" numberOfLines={2}>
            {plan.note.trim()}
          </ThemedText>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  well: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  facts: {
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  past: {
    opacity: 0.8,
  },
});
