import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { LogoMark } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

import { DEFAULT_SEAL, SEALS, validMonogram, type SealId } from '../lib/envelope-style';

export type WaxSealProps = {
  /** The seal's diameter. */
  size?: number;
  /** The wax colour (EverUs Pro); the default seal is the theme's accent. */
  seal?: SealId;
  /** One or two capital letters pressed in place of the EverUs mark; anything else shows the mark. */
  monogram?: string | null;
  /** Read out when the seal stands on its own ("Sealed"); decorative by default. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * A wax seal pressed with the EverUs mark (or the sender's monogram): the accent disc (or the chosen wax colour), a fine rim
 * and the mark in the disc's ink.
 */
export function WaxSeal({ size = 48, seal = DEFAULT_SEAL, monogram = null, accessibilityLabel, style }: WaxSealProps) {
  const theme = useTheme();
  const rim = Math.max(2, Math.round(size * 0.08));
  const colour = SEALS[seal];
  const fill = colour?.fill ?? theme.primary;
  const ink = colour?.ink ?? theme.onPrimary;
  const letters = validMonogram(monogram);
  return (
    <View
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[styles.seal, { width: size, height: size, borderRadius: size / 2, backgroundColor: fill, boxShadow: theme.shadowRaised }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.rim, { margin: rim, borderRadius: size / 2, borderColor: colour ? ink : theme.primarySoft }]} />
      {letters ? (
        // Decorative and fixed to the seal's size, so it doesn't grow with the phone's text size.
        <ThemedText type="title" allowFontScaling={false} numberOfLines={1} style={{ color: ink, fontSize: size * (letters.length === 1 ? 0.44 : 0.34), lineHeight: size * 0.5 }}>
          {letters}
        </ThemedText>
      ) : (
        <LogoMark size={size * 0.36} tint={ink} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  seal: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rim: {
    borderWidth: 1,
    opacity: 0.55,
  },
});
