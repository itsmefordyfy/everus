import { useLocalSearchParams } from 'expo-router';

import { ExpenseFormScreen } from '@/features/money';

/** A new expense (in `?budget=`, for the date in `?plan=`, or on its own), or with `?edit=<id>` change or remove one. */
export default function ExpenseFormRoute() {
  const { budget, plan, edit } = useLocalSearchParams<{ budget?: string; plan?: string; edit?: string }>();
  return <ExpenseFormScreen budgetId={budget || null} planId={plan || null} editId={edit || null} />;
}
