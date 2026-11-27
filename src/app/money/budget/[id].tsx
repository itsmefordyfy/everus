import { useLocalSearchParams } from 'expo-router';

import { BudgetDetailScreen } from '@/features/money';

/** One budget. */
export default function BudgetRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BudgetDetailScreen id={id} />;
}
