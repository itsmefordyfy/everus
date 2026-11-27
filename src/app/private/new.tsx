import { useLocalSearchParams } from 'expo-router';

import { isJournalKind, NewEntryEditor } from '@/features/private';

/** `?kind=entry|gratitude|reflection|note`; anything else opens a journal entry. */
export default function NewPrivateEntryRoute() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  return <NewEntryEditor kind={isJournalKind(kind) ? kind : 'entry'} />;
}
