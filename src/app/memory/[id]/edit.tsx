import { Stack, useLocalSearchParams } from 'expo-router';

import { memoryCaptionHelper } from '@/features/companion';
import { EditMemoryScreen, SHEET_PRESENTATION } from '@/features/story';

/** Edit a memory (a page sheet once the root stack registers it; see `storyStackScreens`). */
export default function EditMemoryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={SHEET_PRESENTATION} />
      <EditMemoryScreen memoryId={id} captionHelper={memoryCaptionHelper} />
    </>
  );
}
