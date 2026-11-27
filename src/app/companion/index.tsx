import { useLocalSearchParams } from 'expo-router';

import { CompanionSheet } from '@/features/companion';

/** `/companion`: Ask Evy, straight into the chat. `?mode=<mode>` starts that mode, `?chat=<id>` reopens a saved chat. */
export default function CompanionRoute() {
  const params = useLocalSearchParams<{ mode?: string; chat?: string }>();
  return <CompanionSheet mode={params.mode} chat={params.chat} />;
}
