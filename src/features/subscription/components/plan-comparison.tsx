import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { PLAN_ROWS, SUBSCRIPTION_STRINGS as S, type PlanRowValue } from '../strings';
import { PlusBadge } from './plus-badge';

/**
 * Free and Pro side by side (EverUs sells one plan: the Pro column is the `ai` values, which include everything), generated from `PLAN_ROWS` (one list, so the paywall and the store copy can't
 * drift). A check, a dash or a few words; each row reads as one sentence to a screen reader.
 */
export function PlanComparison() {
  const theme = useTheme();
  const columns = ['free', 'ai'] as const;
  const spoken = (value: PlanRowValue) => (value === true ? S.yes : value === false ? S.no : value);
  return (
    <View style={styles.wrap}>
      <ThemedText type="section" accessibilityRole="header">
        {S.compare}
      </ThemedText>
      <Card padded={false}>
        <View style={[styles.row, styles.head, { borderBottomColor: theme.border }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.label} />
          {columns.map((column) =>
            column === 'free' ? (
              <ThemedText key={column} type="overline" themeColor="textSecondary" style={styles.cell}>
                {S.compareColumns[column].toUpperCase()}
              </ThemedText>
            ) : (
              // Pro is always marked with the padlock (owner, 2026-11-23: "all the Pro tags should use padlock icons").
              <View key={column} style={styles.cell}>
                <PlusBadge />
              </View>
            ),
          )}
        </View>
        {PLAN_ROWS.map((row, index) => (
          <View
            key={row.label}
            accessible
            accessibilityLabel={`${row.label}. ${S.compareColumns.free}: ${spoken(row.free)}. ${S.compareColumns.ai}: ${spoken(row.ai)}.`}
            style={[styles.row, index < PLAN_ROWS.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }]}>
            <ThemedText type="secondary" style={styles.label}>
              {row.label}
            </ThemedText>
            {columns.map((column) => (
              <View key={column} style={styles.cell}>
                <Value value={row[column]} />
              </View>
            ))}
          </View>
        ))}
      </Card>
    </View>
  );
}

function Value({ value }: { value: PlanRowValue }) {
  if (value === true) return <Icon name="check" size={18} color="primaryText" strokeWidth={2.25} />;
  if (value === false) return <Icon name="minus" size={16} color="textTertiary" />;
  return (
    <ThemedText type="caption" themeColor="textSecondary" style={styles.valueText}>
      {value}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.one,
  },
  head: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: {
    flex: 2,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    textAlign: 'center',
  },
  valueText: {
    textAlign: 'center',
  },
});
