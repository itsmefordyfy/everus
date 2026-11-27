import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Card } from '@/components/ui/card';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { LetterThemeId } from '../lib/themes';
import { LetterBackground } from './letter-background';

export type LetterPaperProps = {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Roomier inside, for a letter read in full. */
  spacious?: boolean;
  /** The stationery the letter was written on (`lib/themes.ts`); plain paper when left out. */
  theme?: LetterThemeId;
  /** The writer's own photo as the stationery (owner, 2026-11-23): drawn under the words in place of a theme. */
  photoUri?: string | null;
  style?: StyleProp<ViewStyle>;
};

/**
 * A sheet of stationery: the card surface lifted off the page by a soft drop shadow, with no inner border (owner,
 * 2026-11-23: "remove the line around the letter", "add drop shadows behind it"). A themed
 * letter (hearts, sky…) is printed on that paper: the pattern fills the sheet itself, under the words (owner, 2026-11-23:
 * "the background should be inside the letter, not behind"), with a soft wash of the page color over it so the words
 * read on every theme and in dark mode.
 */
export function LetterPaper({ children, onPress, accessibilityLabel, spacious = false, theme: letterTheme = 'plain', photoUri = null, style }: LetterPaperProps) {
  const theme = useTheme();
  const themed = letterTheme !== 'plain' && !photoUri;
  return (
    <Card onPress={onPress} accessibilityLabel={accessibilityLabel} padded={false} style={[{ boxShadow: theme.shadowRaised }, style]}>
      {themed && <LetterBackground theme={letterTheme} radius={Radius.card} scale={spacious ? 1.15 : 1} />}
      {themed && <View pointerEvents="none" style={[styles.wash, { backgroundColor: theme.backgroundElement }]} />}
      {photoUri ? (
        <>
          <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" transition={150} accessible={false} />
          {/* A stronger wash than a theme's: a photo is busy, and the words must stay readable on any of them. */}
          <View pointerEvents="none" style={[styles.wash, styles.photoWash, { backgroundColor: theme.backgroundElement }]} />
        </>
      ) : null}
      <View style={styles.fill}>
        <View style={[styles.inside, spacious && styles.spacious]}>{children}</View>
      </View>
    </Card>
  );
}

/** How much of the page color lies over a theme's pattern: the pattern still shows through, the words stay crisp. */
const WASH_OPACITY = 0.5;
const PHOTO_WASH_OPACITY = 0.7;

const styles = StyleSheet.create({
  fill: {
    flexGrow: 1,
  },
  wash: {
    ...StyleSheet.absoluteFill,
    opacity: WASH_OPACITY,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
  },
  photo: {
    ...StyleSheet.absoluteFill,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
  },
  photoWash: {
    opacity: PHOTO_WASH_OPACITY,
  },
  inside: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.four,
    gap: Spacing.two,
  },
  spacious: {
    paddingHorizontal: Spacing.four + Spacing.one,
    paddingVertical: Spacing.five,
    gap: Spacing.three,
  },
});
