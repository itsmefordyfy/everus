import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { DISTANCE_STRINGS } from '../strings';
import { callWindow, clockIn, dayDifference, dayPartOf, formatTimeIn, hoursAhead, isAwakeAt, type DayPart } from '../lib/zones';
import type { DistancePerson } from '../hooks/use-distance';

const S = DISTANCE_STRINGS.clocks;

export type TwoClocksCardProps = {
  me: DistancePerson;
  partner: DistancePerson;
  linked: boolean;
  now: Date;
};

const PART_LABEL: Record<DayPart, string> = { morning: S.morning, afternoon: S.afternoon, evening: S.evening, night: S.night };

/**
 * Both of your clocks side by side, with a sun or a moon, who is probably asleep, how far apart the hours are, and the
 * next time you're both awake to talk. Your own clock is the phone's; theirs is the zone their phone keeps on their row.
 */
export function TwoClocksCard({ me, partner, linked, now }: TwoClocksCardProps) {
  const ready = !!me.zone && !!partner.zone;
  return (
    <Card style={styles.card}>
      <ThemedText type="overline" themeColor="textSecondary">
        {S.title.toUpperCase()}
      </ThemedText>
      <View style={styles.row}>
        <Clock label={S.you} person={me} now={now} reference={partner.zone} />
        <Clock label={partner.name} person={partner} now={now} reference={me.zone} />
      </View>
      <Divider />
      {ready ? (
        <Summary me={me as Ready} partner={partner as Ready} now={now} />
      ) : (
        <ThemedText type="secondary" themeColor="textSecondary">
          {linked ? S.partnerMissing(partner.name) : S.partnerSolo}
        </ThemedText>
      )}
    </Card>
  );
}

type Ready = DistancePerson & { zone: string };

function Clock({ label, person, now, reference }: { label: string; person: DistancePerson; now: Date; reference: string | null }) {
  const theme = useTheme();
  if (!person.zone) {
    return (
      <View style={styles.clock}>
        <ThemedText type="label" themeColor="textSecondary" numberOfLines={1}>
          {label}
        </ThemedText>
        <ThemedText type="figureSmall" themeColor="textTertiary">
          –
        </ThemedText>
      </View>
    );
  }
  const clock = clockIn(person.zone, now);
  const part = dayPartOf(clock.hour);
  const awake = isAwakeAt(clock.minutesOfDay);
  const time = formatTimeIn(person.zone, now);
  const offset = reference ? dayDifference(person.zone, reference, now) : 0;
  return (
    <View style={styles.clock} accessible accessibilityLabel={S.accessibility(label, time, `${PART_LABEL[part]}${awake ? '' : `, ${S.asleep.toLowerCase()}`}`)}>
      <View style={styles.who}>
        <View style={[styles.well, { backgroundColor: theme.primarySoft }]}>
          <Icon name={part === 'night' ? 'moon' : 'sun'} size={16} color="primary" />
        </View>
        <ThemedText type="label" themeColor="textSecondary" numberOfLines={1} style={styles.name}>
          {label}
        </ThemedText>
      </View>
      <ThemedText type="figureSmall" selectable>
        {time}
      </ThemedText>
      <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
        {[person.city, offset === 1 ? S.tomorrow : offset === -1 ? S.yesterday : null].filter(Boolean).join(' · ') || PART_LABEL[part]}
      </ThemedText>
      <ThemedText type="caption" themeColor={awake ? 'textSecondary' : 'statusWarn'}>
        {awake ? PART_LABEL[part] : S.asleep}
      </ThemedText>
    </View>
  );
}

function Summary({ me, partner, now }: { me: Ready; partner: Ready; now: Date }) {
  const hours = hoursAhead(partner.zone, me.zone, now);
  const window = callWindow(me.zone, partner.zone, now);
  let call: string;
  if (!window) call = S.noCall;
  else if (window.openNow) call = S.callNow(formatTimeIn(me.zone, window.end));
  else {
    const sameDay = clockIn(me.zone, window.start).day === clockIn(me.zone, now).day;
    call = S.callLater(sameDay ? S.callToday : S.callTomorrow, formatTimeIn(me.zone, window.start), formatTimeIn(me.zone, window.end));
  }
  return (
    <View style={styles.summary}>
      <ThemedText type="secondarySemiBold">{hours === 0 ? S.sameTime : S.ahead(partner.name, hours)}</ThemedText>
      <View style={styles.callRow}>
        <Icon name="phone" size={16} color={window?.openNow ? 'primary' : 'textSecondary'} />
        <ThemedText type="secondary" themeColor={window?.openNow ? 'primaryText' : 'textSecondary'} style={styles.call}>
          {call}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  clock: {
    flex: 1,
    gap: Spacing.half,
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.one,
  },
  well: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    flexShrink: 1,
  },
  summary: {
    gap: Spacing.two,
  },
  callRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  call: {
    flex: 1,
  },
});
