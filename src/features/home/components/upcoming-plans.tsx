import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Icon } from '@/components/ui/icon';
import { ripple } from '@/components/ui/press';
import { Section } from '@/components/ui/section';
import type { PlanRow } from '@/db/schema';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { HOME_STRINGS } from '../strings';

export type UpcomingPlansProps = {
  plans: readonly PlanRow[];
  onOpen: (id: string) => void;
  onSeeAll: () => void;
  onPlan: () => void;
};

/** The next three planned dates, each with a small calendar leaf; or one quiet line inviting to plan one. */
export function UpcomingPlans({ plans, onOpen, onSeeAll, onPlan }: UpcomingPlansProps) {
  return (
    <Section title={HOME_STRINGS.plans.title} actionLabel={HOME_STRINGS.plans.seeAll} onAction={onSeeAll}>
      <Card padded={false}>
        {plans.length === 0 ? (
          <View style={styles.none}>
            <ThemedText type="secondary" themeColor="textSecondary" style={styles.noneText}>
              {HOME_STRINGS.plans.none}
            </ThemedText>
            <Button title={HOME_STRINGS.plans.planOne} variant="ghost" icon="calendar-plus" onPress={onPlan} />
          </View>
        ) : (
          <View style={styles.clip}>
            {plans.map((plan, index) => (
              <Fragment key={plan.id}>
                {index > 0 && <Divider />}
                <PlanRowView plan={plan} onPress={() => onOpen(plan.id)} />
              </Fragment>
            ))}
          </View>
        )}
      </Card>
    </Section>
  );
}

function PlanRowView({ plan, onPress }: { plan: PlanRow; onPress: () => void }) {
  const theme = useTheme();
  const at = new Date(plan.planned_for ?? '');
  const day = at.toLocaleDateString(undefined, { day: 'numeric' });
  const month = at.toLocaleDateString(undefined, { month: 'short' }).toUpperCase();
  const when = `${at.toLocaleDateString(undefined, { weekday: 'long' })} · ${at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
  const detail = [when, plan.place_name].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${plan.title}, ${at.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}, ${detail}`}
      onPress={onPress}
      android_ripple={ripple(theme.ripple)}
      style={({ pressed }) => [styles.row, pressed && process.env.EXPO_OS !== 'android' && { backgroundColor: theme.backgroundSelected }]}>
      <View style={[styles.leaf, { backgroundColor: theme.primarySoft }]}>
        <ThemedText type="figureSmall" themeColor="primary">
          {day}
        </ThemedText>
        <ThemedText type="caption" themeColor="primary">
          {month}
        </ThemedText>
      </View>
      <View style={styles.text}>
        <ThemedText type="bodySemiBold" numberOfLines={1}>
          {plan.title}
        </ThemedText>
        <ThemedText type="secondary" themeColor="textSecondary" numberOfLines={1}>
          {detail}
        </ThemedText>
      </View>
      <Icon name="chevron-right" size={18} color="textTertiary" />
    </Pressable>
  );
}

const LEAF = 52;

const styles = StyleSheet.create({
  clip: {
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouchSize + Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  leaf: {
    width: LEAF,
    height: LEAF,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  none: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three + Spacing.one,
    paddingVertical: Spacing.three,
  },
  noneText: {
    flexShrink: 1,
  },
});
