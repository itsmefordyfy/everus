import { Pressable, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Icon } from '@/components/ui/icon';
import { ripple, showsPressed } from '@/components/ui/press';
import { MinTouchSize, Spacing } from '@/constants/theme';
import { KIND_ICONS, type UpcomingEvent } from '@/features/milestones';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/calendar';
import { nextAnniversary } from '@/lib/dates';

import { HOME_STRINGS } from '../strings';

const S = HOME_STRINGS.anniversary;

export type AnniversaryCardProps = {
  startDate: string | null;
  now: Date;
  /** What else comes next (milestones, birthdays), soonest first. */
  events: readonly UpcomingEvent[];
  /** The celebration may show Evy; false when another Evy is already on the screen. */
  allowEvy: boolean;
  onOpenEvent: (event: UpcomingEvent) => void;
  onOpenMilestones: () => void;
};

const dayAndMonth = (day: string) => formatDate(day, { day: 'numeric', month: 'long', year: undefined });

/**
 * The countdown to the next anniversary of the day it began ("Your 3rd anniversary · in 42 days · 14 March", the date
 * in Playfair italic), and on the day itself a quiet celebration with Evy. Under it, the next milestones and birthdays.
 */
export function AnniversaryCard({ startDate, now, events, allowEvy, onOpenEvent, onOpenMilestones }: AnniversaryCardProps) {
  const theme = useTheme();
  const next = startDate ? nextAnniversary(startDate, now) : null;
  // A milestone kept for the same anniversary would say the same thing twice.
  const others = events.filter((event) => !(next && event.kind === 'anniversary' && event.date === next.date)).slice(0, 3);
  if (!next && others.length === 0) return null;
  const today = next?.inDays === 0;

  return (
    <Card shape="hero" style={styles.card}>
      {next &&
        (today ? (
          <View style={styles.celebration} accessible accessibilityRole="header">
            {allowEvy && <Evy pose="anniversary" size={120} />}
            <ThemedText type="title" style={styles.center}>
              {S.todayTitle(next.years)}
            </ThemedText>
            <ThemedText type="special" themeColor="textSecondary" style={styles.center}>
              {S.todayMessage(next.years)}
            </ThemedText>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${S.yours(next.years)}, ${S.countdown(next.inDays)}, ${dayAndMonth(next.date)}`}
            onPress={onOpenMilestones}
            android_ripple={ripple(theme.ripple)}
            style={({ pressed }) => [styles.anniversary, showsPressed(pressed) && styles.pressed]}>
            <ThemedText type="overline" themeColor="textSecondary">
              {S.eyebrow.toUpperCase()}
            </ThemedText>
            <ThemedText type="title">{S.yours(next.years)}</ThemedText>
            <View style={styles.when}>
              <ThemedText type="figureSmall" themeColor="primary">
                {S.countdown(next.inDays)}
              </ThemedText>
              <ThemedText type="date" themeColor="textSecondary">
                {dayAndMonth(next.date)}
              </ThemedText>
            </View>
          </Pressable>
        ))}
      {others.length > 0 && (
        <View style={styles.events}>
          {next && <Divider />}
          <View style={styles.eventsHeader}>
            <ThemedText type="overline" themeColor="textSecondary">
              {S.comingUp.toUpperCase()}
            </ThemedText>
            <Pressable accessibilityRole="button" accessibilityLabel={S.seeAll} onPress={onOpenMilestones} hitSlop={12}>
              <ThemedText type="secondarySemiBold" themeColor="primary">
                {S.seeAll}
              </ThemedText>
            </Pressable>
          </View>
          {others.map((event) => (
            <EventRow key={event.key} event={event} onPress={() => onOpenEvent(event)} />
          ))}
        </View>
      )}
    </Card>
  );
}

function EventRow({ event, onPress }: { event: UpcomingEvent; onPress: () => void }) {
  const theme = useTheme();
  const when = event.inDays === 0 ? S.eventToday : S.eventIn(event.inDays);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${event.title}, ${when}, ${dayAndMonth(event.date)}`} onPress={onPress} android_ripple={ripple(theme.ripple)} style={({ pressed }) => [styles.event, showsPressed(pressed) && styles.pressed]}>
      <View style={[styles.eventIcon, { backgroundColor: theme.primarySoft }]}>
        <Icon name={KIND_ICONS[event.kind]} size={16} color="primary" />
      </View>
      <View style={styles.eventText}>
        <ThemedText type="secondarySemiBold" numberOfLines={1}>
          {event.title}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {dayAndMonth(event.date)}
        </ThemedText>
      </View>
      <ThemedText type="caption" themeColor={event.inDays === 0 ? 'primary' : 'textSecondary'} tabular>
        {when}
      </ThemedText>
    </Pressable>
  );
}

const EVENT_ICON = 32;

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  celebration: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  anniversary: {
    gap: Spacing.one,
  },
  when: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: Spacing.two,
    marginTop: Spacing.one,
  },
  events: {
    gap: Spacing.two,
  },
  eventsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.one,
  },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouchSize,
  },
  eventIcon: {
    width: EVENT_ICON,
    height: EVENT_ICON,
    borderRadius: EVENT_ICON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventText: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.6,
  },
});
