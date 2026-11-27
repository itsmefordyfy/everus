import { useLocalSearchParams } from 'expo-router';

import { SavingsDetailScreen } from '@/features/money';

/** One savings account. */
export default function SavingsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SavingsDetailScreen id={id} />;
}
