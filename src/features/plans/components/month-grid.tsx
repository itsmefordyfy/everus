import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ripple } from '@/components/ui/press';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { firstWeekday, formatDate, monthGrid, todayISO, type CalendarMonth, type ISODate } from '@/lib/calendar';

import { dotsFor, type DayItem } from '../lib/calendar-days';
import { PLANS_STRINGS } from '../strings';
import { DOT_COLORS } from './plan-look';

export type MonthGridProps = {
  month: CalendarMonth;
  items: Map<string, DayItem[]>;
  /** The picked day; none in the compact preview. */
  selected?: ISODate | null;
  /** Makes each day a button; without it the grid is a picture (the tab's preview, opened as a whole). */
  onSelect?: (day: ISODate) => void;
  /** Smaller cells for the tab's preview. */
  compact?: boolean;
};

/** Weekday initials from the phone's own first weekday ("S M T W T F S"). */
function weekdayInitials(start: number): string[] {
  // 4 January 1970 was a Sunday.
  return Array.from({ length: 7 }, (_, index) => new Date(1970, 0, 4 + ((start + index) % 7)).toLocaleDateString(undefined, { weekday: 'narrow' }));
}

/** A month of days with a dot for each kind of thing on it (plans, milestones, the anniversary, birthdays). */
export function MonthGrid({ month, items, selected = null, onSelect, compact = false }: MonthGridProps) {
  const theme = useTheme();
  const start = firstWeekday();
  const weeks = monthGrid(month, start);
  const today = todayISO();
  const cellHeight = compact ? 36 : MinTouchSize + Spacing.two;
  return (
    <View style={styles.grid}>
      <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {weekdayInitials(start).map((label, index) => (
          <ThemedText key={index} type="caption" themeColor="textTertiary" style={styles.weekday}>
            {label}
          </ThemedText>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View key={row} style={styles.week}>
          {week.map((day, column) => {
            if (!day) return <View key={column} style={[styles.cell, { height: cellHeight }]} />;
            const dots = dotsFor(items.get(day));
            const isSelected = day === selected;
            const isToday = day === today;
            const number = (
              <>
                {/* Always a background (transparent when plain): an Android view that gains one later keeps square corners. */}
                <View style={[styles.number, { backgroundColor: isSelected ? theme.primary : isToday ? theme.primarySoft : 'transparent' }]}>
                  <ThemedText type={compact ? 'caption' : 'secondarySemiBold'} themeColor={isSelected ? 'onPrimary' : isToday ? 'primary' : 'text'} tabular>
                    {Number(day.slice(8))}
                  </ThemedText>
                </View>
                <View style={styles.dots}>
                  {dots.map((type) => (
                    <View key={type} style={[styles.dot, { backgroundColor: theme[DOT_COLORS[type]] }]} />
                  ))}
                </View>
              </>
            );
            if (!onSelect) {
              return (
                <View key={column} style={[styles.cell, { height: cellHeight }]}>
                  {number}
                </View>
              );
            }
            return (
              <Pressable
                key={column}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={PLANS_STRINGS.calendar.dayLabel(formatDate(day, { weekday: 'long', month: 'long', day: 'numeric', year: undefined }), items.get(day)?.length ?? 0)}
                onPress={() => onSelect(day)}
                android_ripple={ripple(theme.ripple, true)}
                style={({ pressed }) => [styles.cell, { height: cellHeight }, pressed && styles.pressed]}>
                {number}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: Spacing.half,
  },
  week: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    paddingBottom: Spacing.one,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
  },
  number: {
    minWidth: 30,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: 3,
    height: 5,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  pressed: {
    opacity: 0.6,
  },
});
