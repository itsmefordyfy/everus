import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { Spacing } from '@/constants/theme';
import { PlusBadge } from '@/features/subscription';
import { monthOf, todayISO } from '@/lib/calendar';

import { useCalendarSources } from '../hooks/use-plans';
import { itemsForMonth } from '../lib/calendar-days';
import { PLANS_STRINGS } from '../strings';
import { MonthGrid } from './month-grid';

const S = PLANS_STRINGS;

export type CalendarPreviewProps = {
  onOpen: () => void;
  /** The calendar is EverUs Plus and this couple doesn't have it: the Plus pill in place of "See all" (the tap opens the paywall). */
  locked?: boolean;
};

/** This month at a glance on the tab: the grid with its dots; a tap opens the full calendar. */
export function CalendarPreview({ onOpen, locked = false }: CalendarPreviewProps) {
  const sources = useCalendarSources();
  const month = monthOf(todayISO());
  const title = new Date(month.year, month.month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const items = sources.data ? itemsForMonth(sources.data, month.year, month.month + 1) : null;
  const count = items ? [...items.values()].reduce((sum, list) => sum + list.length, 0) : 0;
  return (
    <Card onPress={onOpen} accessibilityLabel={`${S.calendar.title}, ${title}, ${S.calendarCard.summary(count)}`}>
      <View style={styles.header}>
        <View style={styles.text}>
          <ThemedText type="overline" themeColor="textSecondary">
            {S.calendarCard.title.toUpperCase()}
          </ThemedText>
          <ThemedText type="section">{title}</ThemedText>
          <ThemedText type="secondary" themeColor="textSecondary">
            {S.calendarCard.summary(count)}
          </ThemedText>
        </View>
        {locked ? (
          <PlusBadge />
        ) : (
          <View style={styles.open}>
            <ThemedText type="secondarySemiBold" themeColor="primary">
              {S.calendarCard.seeAll}
            </ThemedText>
            <Icon name="chevron-right" size={18} color="primary" />
          </View>
        )}
      </View>
      {/* A failed read shows the plain month: the card still opens the calendar, which shows the error with a retry. */}
      {sources.isPending ? <SkeletonBlock height={220} /> : <MonthGrid month={month} items={items ?? new Map()} compact />}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  open: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
  },
});
