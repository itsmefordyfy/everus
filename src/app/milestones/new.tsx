import { useLocalSearchParams } from 'expo-router';

import { NewEntryScreen } from '@/features/new-entry';

/** Add a milestone; the sheet also offers "A memory", swapping the form inside the same sheet. */
export default function NewMilestoneRoute() {
  const { kind, date, title } = useLocalSearchParams<{ kind?: string; date?: string; title?: string }>();
  return <NewEntryScreen initialType="milestone" kind={kind} date={date ?? null} title={title ?? null} />;
}
