import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ProfileAvatarProps = {
  /** The person's name: their initials when there's no photo, and what screen readers hear. */
  name: string;
  /** A photo's URI; initials show while it's missing. */
  uri?: string | null;
  size?: number;
  /** A ring in the page color, for avatars that overlap a photo or each other (the couple header). */
  ring?: boolean;
  /** What screen readers hear; the name by default. Pass an empty string where the name is already read nearby. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** Up to two initials from a name ("Alex Rivera" → "AR", "Sam" → "S"). */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((word) => Array.from(word)[0]?.toUpperCase() ?? '').join('');
}

/** A round profile picture, or the person's initials in Playfair on the accent's soft tint. */
export function ProfileAvatar({ name, uri, size = 48, ring = false, accessibilityLabel, style }: ProfileAvatarProps) {
  const theme = useTheme();
  const ringWidth = ring ? Math.max(2, Math.round(size / 24)) : 0;
  const label = accessibilityLabel ?? name;
  return (
    <View
      accessible={label.length > 0}
      accessibilityRole={label.length > 0 ? 'image' : undefined}
      accessibilityLabel={label || undefined}
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.primarySoft },
        ring && { borderWidth: ringWidth, borderColor: theme.background },
        style,
      ]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessible={false} />
      ) : (
        <ThemedText themeColor="primaryText" style={{ fontFamily: Fonts.serif, fontWeight: 600, fontSize: size * 0.4, lineHeight: size * 0.5 }} maxFontSizeMultiplier={1}>
          {initialsOf(name)}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
