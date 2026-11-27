import { Stack } from 'expo-router';

import { HeaderIconButton } from '@/components/header-icon-button';
import { MILESTONE_STRINGS, MilestonesScreen, useAddMilestone } from '@/features/milestones';
import { PlusLock } from '@/features/subscription';

export default function MilestonesRoute() {
  const { add, locked } = useAddMilestone();
  // Free's eleventh milestone opens the paywall instead (the lock on the button says so).
  const addButton = (
    <PlusLock locked={locked}>
      <HeaderIconButton icon="plus" tint="primary" accessibilityLabel={MILESTONE_STRINGS.add} onPress={add} />
    </PlusLock>
  );
  /** iOS 26 wraps header items in glass; the round button brings its own, so the shared one is hidden. */
  const headerRight =
    process.env.EXPO_OS === 'ios' ? { unstable_headerRightItems: () => [{ type: 'custom' as const, element: addButton, hidesSharedBackground: true }] } : { headerRight: () => addButton };
  return (
    <>
      <Stack.Screen options={headerRight} />
      <MilestonesScreen />
    </>
  );
}
