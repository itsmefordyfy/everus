import { useLocalSearchParams } from 'expo-router';

import { EditEntryEditor } from '@/features/private';

export default function PrivateEntryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditEntryEditor id={id} />;
}
