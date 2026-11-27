import { useLocalSearchParams } from 'expo-router';

import { EditMilestoneScreen } from '@/features/milestones';

export default function MilestoneRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditMilestoneScreen id={id} />;
}
