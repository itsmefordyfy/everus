import { ThemedText } from '@/components/themed-text';
import { ListRow } from '@/components/ui/list-row';
import type { BudgetEntryRow } from '@/db/schema';
import { formatMoney } from '@/features/plans/lib/money';
import { formatDate } from '@/lib/calendar';

import { isBudgetCategory } from '../lib/forms';
import { MONEY_STRINGS } from '../strings';
import { CATEGORY_ICONS } from './money-look';

const S = MONEY_STRINGS;

export type ExpenseRowProps = {
  entry: BudgetEntryRow;
  currency: string;
  /** Who paid, as a name; null when not noted. */
  who: string | null;
  /** The budget it's in, if any, named in the subtitle. */
  budgetName?: string | null;
  /** Only me (its own choice, or its budget's). */
  private?: boolean;
  onPress: () => void;
};

/** One expense in a list: its category icon, what it was for, the day, who paid (and its budget), and the amount. */
export function ExpenseRow({ entry, currency, who, budgetName = null, private: only = false, onPress }: ExpenseRowProps) {
  const category = isBudgetCategory(entry.category) ? entry.category : null;
  return (
    <ListRow
      icon={category ? CATEGORY_ICONS[category] : 'wallet'}
      title={entry.note || (category ? S.categories[category] : S.expense.untitled)}
      subtitle={[formatDate(entry.spent_on), who, budgetName, only ? S.budget.private : null].filter(Boolean).join(' · ')}
      trailing={
        <ThemedText type="secondarySemiBold" tabular selectable>
          {formatMoney(entry.amount_cents, currency)}
        </ThemedText>
      }
      onPress={onPress}
    />
  );
}
