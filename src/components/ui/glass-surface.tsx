import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

/**
 * iOS 26 Liquid Glass is there (the design is available and the API exists at runtime: some iOS 26 betas lacked it).
 * Never on Android (the brief: no iOS glass there).
 */
export const hasLiquidGlass = process.env.EXPO_OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

export type GlassSurfaceProps = Omit<ViewProps, 'style'> & {
  children: ReactNode;
  /** Shape and layout. Corners come from `borderRadius`; never clip the glass with `overflow`. */
  style?: StyleProp<ViewStyle>;
  /** How it looks without Liquid Glass (Android, older iOS, web): a solid fill, usually with a soft shadow. */
  fallbackStyle?: StyleProp<ViewStyle>;
  /** `dark`: dark glass for white text over a photo. `theme` follows the app's light or dark mode. */
  appearance?: 'theme' | 'dark';
  /** Reacts to touch, for surfaces that are themselves buttons. */
  interactive?: boolean;
};

/**
 * Liquid Glass for a control that floats over a photo or content (the brief: glass only where it helps, such as
 * controls over photos). Cards, lists, chips and forms stay solid.
 */
export function GlassSurface({ children, style, fallbackStyle, appearance = 'theme', interactive = false, ...rest }: GlassSurfaceProps) {
  if (hasLiquidGlass) {
    return (
      <GlassView glassEffectStyle="regular" colorScheme={appearance === 'dark' ? 'dark' : 'auto'} isInteractive={interactive} style={style} {...rest}>
        {children}
      </GlassView>
    );
  }
  return (
    <View style={[style, fallbackStyle]} {...rest}>
      {children}
    </View>
  );
}
