/**
 * Onboarding (no login, ever): welcome with Evy, my name, my partner's name (a hint on this phone), when the story
 * began, an optional cover photo, Connect (show code / scan / later), and what's shared and private. The lead gates the
 * tabs with `useNeedsOnboarding()` and redirects to `/onboarding`.
 */
export { OnboardingFlow, type OnboardingFlowProps } from './components/onboarding-flow';
export { useNeedsOnboarding } from './hooks/use-needs-onboarding';
export { cleanName, clearPartnerNameHint, partnerDisplayName, partnerNameHint, partnerPhotoHint, setPartnerNameHint, setPartnerPhotoHint, PARTNER_HINT_KEY } from './lib/onboarding-data';

/** Plus surfaces in onboarding, for the gating task: none (onboarding is free, the cover photo included). */
export const PLUS_SURFACES: readonly string[] = [];
