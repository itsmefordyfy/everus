import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { useMoney } from '../hooks/use-money';
import { moneyRoutes } from '../routes';
import { MONEY_STRINGS } from '../strings';

const S = MONEY_STRINGS.entryCard;

/** The way into Money from the Plans tab: how many budgets and savings goals there are, or an invitation to start one. */
export function MoneyEntryCard() {
  const router = useRouter();
  const theme = useTheme();
  const { data } = useMoney();
  // Nothing while it loads or fails: the card is a doorway, never a reason for the tab to show an error.
  if (!data) return null;
  const summary = S.budgetsAndSavings(data.budgets.length, data.accounts.length);
  return (
    <Card onPress={() => router.push(moneyRoutes.home)} accessibilityLabel={`${S.title}. ${summary || S.cta}`}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: theme.primarySoft }]}>
          <Icon name="piggy-bank" size={22} color="primary" />
        </View>
        <View style={styles.text}>
          <ThemedText type="cardTitle">{S.title}</ThemedText>
          <ThemedText type="secondary" themeColor="textSecondary">
            {summary || S.cta}
          </ThemedText>
        </View>
        <Icon name="chevron-right" size={18} color="textTertiary" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: Spacing.half },
});
