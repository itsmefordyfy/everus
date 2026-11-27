import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { PrivateBadge } from '@/components/ui/private-badge';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Spacing, type ThemeColor } from '@/constants/theme';
import type { BudgetRow } from '@/db/schema';
import { formatMoney } from '@/features/plans/lib/money';
import { formatDate } from '@/lib/calendar';
import { isPrivate } from '@/lib/sharing';

import { tripState, type BudgetStatus } from '../lib/money-math';
import { MONEY_STRINGS } from '../strings';

const S = MONEY_STRINGS;

export const LEVEL_TINT: Record<BudgetStatus['level'], ThemeColor | undefined> = { ok: undefined, near: 'warning', over: 'error' };
export const LEVEL_INK: Record<BudgetStatus['level'], ThemeColor> = { ok: 'statusOk', near: 'statusWarn', over: 'statusDanger' };

export type BudgetCardProps = {
  budget: BudgetRow;
  status: BudgetStatus;
  today: string;
  onPress: () => void;
};

/** What a budget says about itself under its name: "Every month", or a trip's days. */
export function budgetSubtitle(budget: BudgetRow, status: BudgetStatus): string {
  if (budget.period === 'trip') return S.budget.trip(formatDate(status.window.start, { year: undefined }), formatDate(status.window.end, { year: undefined }));
  return S.periods.monthly;
}

/** One budget on the Money home: a ring of what's spent (colored by how close it is), its name and kind, what's left. */
export function BudgetCard({ budget, status, today, onPress }: BudgetCardProps) {
  const money = (cents: number) => formatMoney(Math.abs(cents), budget.currency);
  const percent = Math.round(status.fraction * 100);
  const left = status.remainingCents >= 0 ? S.budget.left(money(status.remainingCents)) : S.budget.over(money(status.remainingCents));
  const state = budget.period === 'trip' ? tripState(status.window, today) : null;
  const kind = state ? `${S.tripState[state]} · ${budgetSubtitle(budget, status)}` : budgetSubtitle(budget, status);
  const days = status.daysLeft > 0 && status.remainingCents > 0 ? S.budget.daysLeft(status.daysLeft) : null;
  const summary = [budget.name, kind, S.budget.spentOf(money(status.spentCents), money(status.amountCents)), left, days].filter(Boolean).join(', ');
  return (
    <Card onPress={onPress} accessibilityLabel={summary}>
      <View style={styles.row}>
        <ProgressRing fraction={status.fraction} size={RING} stroke={6} tint={LEVEL_TINT[status.level]} accessibilityLabel={S.budget.progress(percent)}>
          <ThemedText type="secondarySemiBold" themeColor={LEVEL_INK[status.level]} tabular>
            {`${percent}%`}
          </ThemedText>
        </ProgressRing>
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <ThemedText type="cardTitle" numberOfLines={1} style={styles.flex}>
              {budget.name}
            </ThemedText>
            {isPrivate(budget) && <PrivateBadge compact />}
          </View>
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
            {kind}
          </ThemedText>
          <ThemedText type="secondarySemiBold" themeColor={LEVEL_INK[status.level]} tabular numberOfLines={1}>
            {days ? `${left} · ${days}` : left}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" tabular numberOfLines={1}>
            {S.budget.spentOf(money(status.spentCents), money(status.amountCents))}
          </ThemedText>
        </View>
        <Icon name="chevron-right" size={18} color="textTertiary" />
      </View>
    </Card>
  );
}

const RING = 64;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1, gap: Spacing.half },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flexShrink: 1 },
});
