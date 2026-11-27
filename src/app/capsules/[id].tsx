import { useLocalSearchParams } from 'expo-router';

import { CapsuleView } from '@/features/capsules';

export default function CapsuleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CapsuleView id={id} />;
}
