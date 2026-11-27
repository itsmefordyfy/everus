import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { PrivateBadge } from '@/components/ui/private-badge';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Spacing } from '@/constants/theme';
import type { SavingsAccountRow } from '@/db/schema';
import { formatMoney } from '@/features/plans/lib/money';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/calendar';
import { isPrivate } from '@/lib/sharing';

import type { SavingsStatus } from '../lib/money-math';
import { MONEY_STRINGS } from '../strings';

const S = MONEY_STRINGS.savings;

export type SavingsCardProps = { account: SavingsAccountRow; status: SavingsStatus; onPress: () => void };

/** One savings account on the Money home: what's saved, how far along the goal (and by when), with a bar. */
export function SavingsCard({ account, status, onPress }: SavingsCardProps) {
  const theme = useTheme();
  const saved = formatMoney(status.balanceCents, account.currency);
  const target = status.targetCents !== null ? formatMoney(status.targetCents, account.currency) : null;
  const percent = Math.round((status.fraction ?? 0) * 100);
  const by = account.target_date ? S.targetDate(formatDate(account.target_date, { day: undefined, month: 'short' })) : null;
  const goal = status.reached ? S.reached : target ? [S.target(target), by].filter(Boolean).join(' ') : S.noTarget;
  return (
    <Card onPress={onPress} accessibilityLabel={[account.name, `${S.balance} ${saved}`, goal, status.fraction !== null ? S.progress(percent) : null].filter(Boolean).join(', ')}>
      <View style={styles.head}>
        <View style={[styles.well, { backgroundColor: theme.primarySoft }]}>
          <Icon name="piggy-bank" size={20} color="primary" />
        </View>
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <ThemedText type="cardTitle" numberOfLines={1} style={styles.flex}>
              {account.name}
            </ThemedText>
            {isPrivate(account) && <PrivateBadge compact />}
          </View>
          <ThemedText type="caption" themeColor={status.reached ? 'statusOk' : 'textSecondary'} numberOfLines={1}>
            {goal}
          </ThemedText>
        </View>
        <Icon name="chevron-right" size={18} color="textTertiary" />
      </View>
      <View style={styles.amountRow}>
        <ThemedText type="figureSmall" selectable tabular>
          {saved}
        </ThemedText>
        {status.fraction !== null && (
          <ThemedText type="secondarySemiBold" themeColor={status.reached ? 'statusOk' : 'primary'} tabular>
            {S.percent(percent)}
          </ThemedText>
        )}
      </View>
      {status.fraction !== null && <ProgressBar fraction={status.fraction} done={status.reached} accessibilityLabel={S.progress(percent)} />}
    </Card>
  );
}

const WELL = 40;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  well: { width: WELL, height: WELL, borderRadius: WELL / 2, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: Spacing.half },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flexShrink: 1 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: Spacing.three, marginBottom: Spacing.two },
});
