import { useLocalSearchParams } from 'expo-router';

import { BudgetFormScreen } from '@/features/money';

/** New budget (`?period=monthly|trip`, `?plan=` a trip plan to link) or, with `?edit=<id>`, edit one. */
export default function BudgetFormRoute() {
  const { edit, period, plan } = useLocalSearchParams<{ edit?: string; period?: string; plan?: string }>();
  return <BudgetFormScreen editId={edit || null} period={period === 'trip' ? 'trip' : 'monthly'} planId={plan || null} />;
}
