import { useLocalSearchParams } from 'expo-router';

import { ChallengeScreen } from '@/features/connect';

export default function ChallengeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChallengeScreen id={typeof id === 'string' ? id : ''} />;
}
