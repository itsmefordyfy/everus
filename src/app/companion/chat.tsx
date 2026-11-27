import { useLocalSearchParams } from 'expo-router';

import { CompanionSheet } from '@/features/companion';

/** `/companion/chat?mode=<mode>&chat=<id>`: the same chat sheet (the older address links still use). */
export default function CompanionChatRoute() {
  const params = useLocalSearchParams<{ mode?: string; chat?: string }>();
  return <CompanionSheet mode={params.mode} chat={params.chat} />;
}
