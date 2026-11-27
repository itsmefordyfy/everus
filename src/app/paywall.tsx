import { useLocalSearchParams } from 'expo-router';

import { PaywallScreen, paywallReason } from '@/features/subscription';

/** `/paywall?reason=<feature>`: the plans, with the headline for what was tapped. */
export default function PaywallRoute() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  return <PaywallScreen reason={paywallReason(reason)} />;
}
