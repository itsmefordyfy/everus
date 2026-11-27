import { useLocalSearchParams } from 'expo-router';

import { OpenWhenLetter } from '@/features/capsules';

export default function OpenWhenLetterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <OpenWhenLetter id={id} />;
}
