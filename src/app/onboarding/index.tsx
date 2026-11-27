import { Stack } from 'expo-router';

import { OnboardingFlow } from '@/features/onboarding';

/** Onboarding (no login): its own screen, no header, no swipe back to the tabs it gates. */
export default function OnboardingRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <OnboardingFlow />
    </>
  );
}
