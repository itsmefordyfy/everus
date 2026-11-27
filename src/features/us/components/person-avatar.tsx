import type { StyleProp, ViewStyle } from 'react-native';

import { ProfileAvatar } from '@/components/ui/profile-avatar';
import type { PersonRow } from '@/db/schema';
import { useLocalMedia } from '@/features/couple';

export type PersonAvatarProps = {
  person: PersonRow | null;
  /** The name when there's no row yet (the partner's onboarding hint). */
  fallbackName?: string | null;
  /** The photo to show when the row has none (the partner's onboarding photo, until they connect). */
  fallbackUri?: string | null;
  size?: number;
  ring?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** A person's round photo (theirs downloaded on first show when it came from the partner), or their initials. */
export function PersonAvatar({ person, fallbackName, fallbackUri, size, ring, accessibilityLabel, style }: PersonAvatarProps) {
  const uri = useLocalMedia('people', person && (person.photo || person.photo_remote_path) ? person.id : null, 'photo', `${person?.photo ?? ''}|${person?.photo_remote_path ?? ''}`);
  return <ProfileAvatar name={person?.display_name ?? fallbackName ?? '?'} uri={uri ?? fallbackUri} size={size} ring={ring} accessibilityLabel={accessibilityLabel} style={style} />;
}
