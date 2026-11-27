import { useLocalSearchParams } from 'expo-router';

import { NoteReader } from '@/features/notes';

export default function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <NoteReader id={id} />;
}
