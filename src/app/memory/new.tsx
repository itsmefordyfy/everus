import { Stack, useLocalSearchParams } from 'expo-router';

import { NewEntryScreen } from '@/features/new-entry';
import { SHEET_PRESENTATION } from '@/features/story';

/**
 * Add a memory (a page sheet once the root stack registers it; see `storyStackScreens`). Plans' "Turn into a memory"
 * opens it as `?fromPlan=<id>&title=&date=&place=`, which fills the form and links the plan on save. The sheet also offers
 * "A milestone", swapping the form inside the same sheet.
 */
export default function NewMemoryRoute() {
  const { fromPlan, title, date, place } = useLocalSearchParams<{ fromPlan?: string; title?: string; date?: string; place?: string }>();
  return (
    <>
      <Stack.Screen options={SHEET_PRESENTATION} />
      <NewEntryScreen initialType="memory" fromPlan={fromPlan ?? null} title={title ?? null} date={date ?? null} place={place ?? null} />
    </>
  );
}
