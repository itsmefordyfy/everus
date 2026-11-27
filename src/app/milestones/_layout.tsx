import { Stack, useNavigation } from 'expo-router';
import { useLayoutEffect } from 'react';

import { MILESTONE_STRINGS } from '@/features/milestones';
import { useStackHeaderOptions } from '@/hooks/use-stack-header-options';

export const unstable_settings = { initialRouteName: 'index' };

/** The add and edit forms open as page sheets over the list (iOS's page sheet; Android's modal). */
const SHEET = { presentation: 'modal' } as const;

/**
 * Milestones' own stack: the list, and its forms as sheets. The root stack's header for this folder is hidden, so this
 * stack's headers are the only ones (its first screen still gets the back button from the parent).
 */
export default function MilestonesLayout() {
  const navigation = useNavigation();
  const headerOptions = useStackHeaderOptions();
  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ title: MILESTONE_STRINGS.title }} />
      <Stack.Screen name="new" options={{ ...SHEET, title: MILESTONE_STRINGS.newTitle }} />
      <Stack.Screen name="[id]" options={{ ...SHEET, title: MILESTONE_STRINGS.editTitle }} />
    </Stack>
  );
}
