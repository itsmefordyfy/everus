import { useLocalSearchParams } from 'expo-router';

import { PlanDetailScreen } from '@/features/plans';

/** One plan. */
export default function PlanRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlanDetailScreen id={id} />;
}
