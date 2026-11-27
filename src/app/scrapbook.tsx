import { Stack } from 'expo-router';

import { ScrapbookScreen, SHEET_PRESENTATION } from '@/features/story';
import { PlusGate } from '@/features/subscription';

/** The scrapbook PDF export (a page sheet once the root stack registers it; see `storyStackScreens`). EverUs Plus. */
export default function ScrapbookRoute() {
  return (
    <>
      <Stack.Screen options={SHEET_PRESENTATION} />
      <PlusGate feature="scrapbook">
        <ScrapbookScreen />
      </PlusGate>
    </>
  );
}
