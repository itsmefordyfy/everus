import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import type { PlanPackage } from '../lib/types';
import { SUBSCRIPTION_STRINGS as S } from '../strings';

export type PlanCardProps = {
  pkg: PlanPackage;
  test: boolean;
  /** Whole percent a year saves against twelve months; null when there is nothing honest to claim. */
  saving: number | null;
  selected: boolean;
  /** The plan the person is on, marked "Your plan" beside the Save pill (the plan screen's switcher). */
  current?: boolean;
  disabled: boolean;
  onSelect: () => void;
};

/** One plan to pick, Pawfetti's card: its name with the monthly equivalent or the trial under it, the price on the right, and "Save N%" on the card's edge. */
export function PlanCard({ pkg, test, saving, selected, current = false, disabled, onSelect }: PlanCardProps) {
  const theme = useTheme();
  const yearly = pkg.period === 'yearly';
  const name = yearly ? S.yearly : S.monthly;
  const shown = test ? S.testPrice(pkg.priceString) : pkg.priceString;
  const price = yearly ? S.perYear(shown) : S.perMonth(shown);
  const detail = [yearly && pkg.pricePerMonthString ? S.yearlyPerMonth(pkg.pricePerMonthString) : null, pkg.trialDays ? S.trial(pkg.trialDays) : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={[name, price, saving ? S.save(saving) : null, detail].filter(Boolean).join(', ')}
      disabled={disabled}
      onPress={() => {
        tapFeedback();
        onSelect();
      }}
      style={({ pressed }) => [styles.plan, { backgroundColor: selected ? theme.primarySoft : theme.backgroundElement, borderColor: selected ? theme.primary : theme.border }, pressed && styles.pressed]}>
      <View style={[styles.radio, { borderColor: selected ? theme.primary : theme.textTertiary }]}>{selected && <View style={[styles.radioDot, { backgroundColor: theme.primary }]} />}</View>
      <View style={styles.planText}>
        <ThemedText type="cardTitle">{name}</ThemedText>
        {detail !== '' && (
          <ThemedText type="secondary" themeColor="textSecondary" tabular>
            {detail}
          </ThemedText>
        )}
      </View>
      <ThemedText type="cardTitle" tabular>
        {price}
      </ThemedText>
      {((saving !== null && saving > 0) || current) && (
        <View style={styles.tags}>
          {current && (
            <View style={[styles.tag, { backgroundColor: theme.backgroundSelected }, { borderColor: theme.primary, borderWidth: 1.5 }]}>
              <ThemedText type="overline" style={[styles.tagText, { color: theme.text }]}>
                {S.current}
              </ThemedText>
            </View>
          )}
          {saving !== null && saving > 0 && (
            <View style={[styles.tag, { backgroundColor: theme.backgroundSelected }, selected && { borderColor: theme.primary, borderWidth: 1.5 }]}>
              <ThemedText type="overline" style={[styles.tagText, { color: theme.text }]} tabular>
                {S.save(saving)}
              </ThemedText>
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouchSize + 24,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    borderWidth: 1.5,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  planText: {
    flex: 1,
    gap: Spacing.half,
  },
  tags: {
    position: 'absolute',
    top: -Spacing.two - 2,
    right: Spacing.three,
    flexDirection: 'row',
    gap: Spacing.one,
  },
  tag: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
  tagText: {
    letterSpacing: 0,
  },
});
