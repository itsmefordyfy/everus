import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Radius, Spacing } from '@/constants/theme';
import { WaxSeal } from '@/features/notes';
import { useTheme } from '@/hooks/use-theme';

import { CAPSULE_STRINGS } from '../strings';

export type EnvelopeProps = {
  /** The words after "Open when", or a capsule's title. */
  condition: string;
  /** "From Leo", "Sealed · Leo hasn't opened it yet"… */
  caption?: string;
  /** Shown over the words ("Open when"); left out for a capsule. */
  overline?: string;
  sealed: boolean;
  /** Draw the wax seal (the ceremony draws its own while it breaks). */
  showSeal?: boolean;
  large?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * An envelope: the card with its flap drawn as a soft V, closed with the wax seal while sealed and folded open after.
 * The condition reads in Playfair italic, like handwriting on the front.
 */
export function Envelope({ condition, caption, overline = CAPSULE_STRINGS.openWhen.openWhen, sealed, showSeal = true, large = false, onPress, accessibilityLabel, style }: EnvelopeProps) {
  const theme = useTheme();
  const sealSize = large ? 64 : 44;
  const flapHeight = large ? 120 : 64;
  const radius = large ? Radius.hero : Radius.card;
  return (
    <Card onPress={onPress} accessibilityLabel={accessibilityLabel} padded={false} shape={large ? 'hero' : 'card'} style={[large && styles.large, style]}>
      <View style={[styles.flap, { height: flapHeight, borderTopLeftRadius: radius, borderTopRightRadius: radius }]} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
          {sealed ? (
            <Path d="M0 0 L50 38 L100 0 Z" fill={theme.primarySoft} stroke={theme.border} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ) : (
            <Path d="M0 0 L50 14 L100 0" fill="none" stroke={theme.border} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          )}
        </Svg>
      </View>
      {sealed && showSeal && <WaxSeal size={sealSize} style={[styles.seal, { marginLeft: -sealSize / 2, top: flapHeight * (38 / 40) - sealSize / 2 }]} />}
      <View style={[styles.words, large && styles.wordsLarge]}>
        <ThemedText type="overline" themeColor="textSecondary">
          {overline.toUpperCase()}
        </ThemedText>
        <ThemedText type={large ? 'title' : 'special'} style={styles.condition} numberOfLines={large ? 3 : 2}>
          {condition}
        </ThemedText>
        {caption ? (
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
            {caption}
          </ThemedText>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  large: {
    minHeight: 280,
  },
  flap: {
    overflow: 'hidden',
  },
  seal: {
    position: 'absolute',
    left: '50%',
  },
  words: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.four,
    gap: Spacing.one,
    alignItems: 'center',
  },
  wordsLarge: {
    paddingTop: Spacing.five + Spacing.three,
    paddingBottom: Spacing.five,
  },
  condition: {
    textAlign: 'center',
  },
});
