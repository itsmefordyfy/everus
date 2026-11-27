import { router, Stack } from 'expo-router';

import { companionStrings, ConsentScreen } from '@/features/companion';

/** "What Evy sees", opened from the chats list or from Our week. */
export default function CompanionConsentRoute() {
  return (
    <>
      <Stack.Screen options={{ title: companionStrings.consent.title }} />
      <ConsentScreen onDone={() => (router.canGoBack() ? router.back() : router.replace('/companion'))} />
    </>
  );
}
