import { useLocalSearchParams } from 'expo-router';

import { AlbumScreen } from '@/features/story';

/** One album's memories; `?choose=1` opens straight into adding memories. */
export default function AlbumRoute() {
  const { id, choose } = useLocalSearchParams<{ id: string; choose?: string }>();
  return <AlbumScreen albumId={id} startChoosing={choose === '1'} />;
}
