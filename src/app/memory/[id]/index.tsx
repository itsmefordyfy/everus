import { Stack, useLocalSearchParams } from 'expo-router';

import { MemoryDetailScreen } from '@/features/story';

/** One memory, photo first. */
export default function MemoryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <MemoryDetailScreen memoryId={id} />
    </>
  );
}
