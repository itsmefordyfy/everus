import { useLocalSearchParams } from 'expo-router';

import { ConfirmLinkScreen } from '@/features/us';

/** "Connect with <name>?" for a scanned, typed or linked code (`?code=`, `?from=onboarding`). */
export default function ConfirmLinkRoute() {
  const { code, from } = useLocalSearchParams<{ code?: string; from?: string }>();
  return <ConfirmLinkScreen code={code} from={from} />;
}
