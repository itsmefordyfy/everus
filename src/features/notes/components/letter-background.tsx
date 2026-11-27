import { useId } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import { LetterThemeColors } from '@/constants/theme';

import { THEME_PATTERNS, type LetterThemeId, type PatternShape } from '../lib/themes';

export type LetterBackgroundProps = {
  theme: LetterThemeId;
  /** The corner radius of what it fills (it draws its own rounded rectangle). */
  radius?: number;
  /** Bigger marks for a large surface (the reader), smaller for a swatch. */
  scale?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * A letter theme's stationery, drawn in code (`lib/themes.ts`): its gradient with the small pattern repeated over it,
 * filling its parent. Nothing for plain paper. Decorative: hidden from VoiceOver and takes no touches.
 */
export function LetterBackground({ theme, radius = 0, scale = 1, style }: LetterBackgroundProps) {
  // Gradient and pattern ids must be unique per drawing (several letters on one screen); `useId` has colons, which
  // `url(#…)` can't take.
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  if (theme === 'plain') return null;
  const colors = LetterThemeColors[theme];
  const pattern = THEME_PATTERNS[theme];
  const stops = colors.stops;
  return (
    <Svg pointerEvents="none" style={[StyleSheet.absoluteFill, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={`g${id}`} x1="0" y1="0" x2="0.35" y2="1">
          {stops.map((color, index) => (
            <Stop key={color} offset={index / (stops.length - 1)} stopColor={color} />
          ))}
        </LinearGradient>
        <Pattern id={`p${id}`} patternUnits="userSpaceOnUse" width={pattern.width * scale} height={pattern.height * scale}>
          {pattern.shapes.map((shape, index) => (
            <Shape key={index} shape={shape} scale={scale} color={colors[shape.fill]} />
          ))}
        </Pattern>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" rx={radius} ry={radius} fill={`url(#g${id})`} />
      <Rect x="0" y="0" width="100%" height="100%" rx={radius} ry={radius} fill={`url(#p${id})`} />
    </Svg>
  );
}

function Shape({ shape, scale, color }: { shape: PatternShape; scale: number; color: string }) {
  const opacity = shape.opacity ?? 1;
  if (shape.kind === 'path') return <Path d={shape.d} fill={color} fillOpacity={opacity} transform={scale === 1 ? undefined : `scale(${scale})`} />;
  if (shape.kind === 'circle') return <Circle cx={shape.cx * scale} cy={shape.cy * scale} r={shape.r * scale} fill={color} fillOpacity={opacity} />;
  return <Ellipse cx={shape.cx * scale} cy={shape.cy * scale} rx={shape.rx * scale} ry={shape.ry * scale} fill={color} fillOpacity={opacity} />;
}
