import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SettingsGroup } from '@/components/ui/settings-group';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addCalendarMonths, formatDate, monthOf, todayISO, type CalendarMonth, type ISODate } from '@/lib/calendar';

import { useCalendarSources } from '../hooks/use-plans';
import { itemsForMonth, type DayItem, type DayItemType } from '../lib/calendar-days';
import { planRoutes } from '../routes';
import { PLANS_STRINGS } from '../strings';
import { clockWords, DAY_ITEM_ICONS, DOT_COLORS, KIND_ICONS } from './plan-look';
import { MonthGrid } from './month-grid';

const S = PLANS_STRINGS;

const LEGEND: { type: DayItemType; label: string }[] = [
  { type: 'plan', label: S.calendar.legendPlan },
  { type: 'milestone', label: S.calendar.legendMilestone },
  { type: 'anniversary', label: S.calendar.legendAnniversary },
  { type: 'birthday', label: S.calendar.legendBirthday },
];

/** The month with everything on it (plans, milestones, the anniversary, birthdays); a day shows its items and adds a plan. */
export function CalendarScreen() {
  const router = useRouter();
  const sources = useCalendarSources();
  const today = todayISO();
  const [month, setMonth] = useState<CalendarMonth>(() => monthOf(today));
  const [selected, setSelected] = useState<ISODate>(today);

  const title = new Date(month.year, month.month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const header = <Stack.Screen options={{ title: S.calendar.title }} />;

  if (sources.isPending)
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  if (sources.isError)
    return (
      <>
        {header}
        <ErrorState message={S.errorBody} onRetry={() => void sources.refetch()} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );

  const items = itemsForMonth(sources.data, month.year, month.month + 1);
  const dayItems = items.get(selected) ?? [];
  const turn = (count: number) => {
    const next = addCalendarMonths(month, count);
    setMonth(next);
    // Keep a day of the shown month picked: today when it's this month, else the 1st.
    const first = `${next.year}-${String(next.month + 1).padStart(2, '0')}-01`;
    setSelected(today.startsWith(first.slice(0, 8)) ? today : first);
  };
  const goToday = () => {
    setMonth(monthOf(today));
    setSelected(today);
  };

  return (
    <>
      {header}
      <Screen>
        <Card>
          <View style={styles.monthBar}>
            <IconButton icon="chevron-left" accessibilityLabel={S.calendar.previous} background="none" color="text" onPress={() => turn(-1)} />
            <ThemedText type="section" accessibilityRole="header" style={styles.monthTitle}>
              {title}
            </ThemedText>
            <IconButton icon="chevron-right" accessibilityLabel={S.calendar.next} background="none" color="text" onPress={() => turn(1)} />
          </View>
          <MonthGrid month={month} items={items} selected={selected} onSelect={setSelected} />
          <View style={styles.legend}>
            {LEGEND.map(({ type, label }) => (
              <View key={type} style={styles.legendItem}>
                <LegendDot type={type} />
                <ThemedText type="caption" themeColor="textSecondary">
                  {label}
                </ThemedText>
              </View>
            ))}
          </View>
        </Card>

        {selected !== today ? <Button title={S.calendar.today} variant="ghost" size="small" icon="calendar" onPress={goToday} style={styles.today} /> : null}

        <View style={styles.day}>
          <ThemedText type="date" themeColor="primary">
            {formatDate(selected, { weekday: 'long', month: 'long', day: 'numeric', year: undefined })}
          </ThemedText>
          {dayItems.length === 0 ? (
            <ThemedText type="body" themeColor="textSecondary">
              {S.calendar.nothingOnDay}
            </ThemedText>
          ) : (
            <SettingsGroup>
              {dayItems.map((item) => (
                <DayRow key={item.key} item={item} onOpen={(href) => router.push(href)} />
              ))}
            </SettingsGroup>
          )}
          <Button title={S.calendar.addOnDay} icon="calendar-plus" variant="secondary" onPress={() => router.push(planRoutes.newPlan('date_idea', selected))} />
        </View>
      </Screen>
    </>
  );
}

function LegendDot({ type }: { type: DayItemType }) {
  const theme = useTheme();
  return <View style={[styles.dot, { backgroundColor: theme[DOT_COLORS[type]] }]} />;
}

type DayRowProps = { item: DayItem; onOpen: (href: ReturnType<typeof planRoutes.plan>) => void };

function DayRow({ item, onOpen }: DayRowProps) {
  switch (item.type) {
    case 'plan':
      return (
        <ListRow
          icon={KIND_ICONS[item.planKind]}
          title={item.title}
          subtitle={S.calendar.planSubtitle(S.kindsSingular[item.planKind], clockWords(item.at))}
          onPress={() => onOpen(planRoutes.plan(item.id))}
        />
      );
    case 'milestone':
      return (
        <ListRow
          icon={DAY_ITEM_ICONS.milestone}
          iconColor="mauve"
          iconBackground="backgroundSelected"
          title={S.calendar.milestoneYears(item.title, item.years)}
          subtitle={S.calendar.milestone}
          onPress={() => onOpen(planRoutes.milestone(item.id))}
        />
      );
    case 'anniversary':
      return <ListRow icon={DAY_ITEM_ICONS.anniversary} iconColor="dustyPink" iconBackground="primarySoft" title={S.calendar.anniversary(item.years)} />;
    case 'birthday':
      return <ListRow icon={DAY_ITEM_ICONS.birthday} iconColor="statusWarn" iconBackground="statusWarnSoft" title={S.calendar.birthday(item.name, item.age)} />;
  }
}

const styles = StyleSheet.create({
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.two,
  },
  monthTitle: {
    flex: 1,
    textAlign: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
    marginTop: Spacing.three,
    justifyContent: 'center',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  today: {
    alignSelf: 'center',
  },
  day: {
    gap: Spacing.three,
  },
});
