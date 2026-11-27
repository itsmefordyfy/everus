import { useLocalSearchParams } from 'expo-router';

import { NoteComposer } from '@/features/notes';

export default function NewNoteScreen() {
  const { kind, prompt } = useLocalSearchParams<{ kind?: string; prompt?: string }>();
  return <NoteComposer kind={kind} prompt={prompt} />;
}
