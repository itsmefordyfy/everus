import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { useThemeSettings } from '@/constants/theme-settings';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { ART_HEIGHT, ART_WIDTH, BOTTOM_SHIFT, WALLPAPERS, type ArtShape } from '@/lib/wallpaper-art';

/** How strongly the picture shows: fainter in dark mode, where pastel art would glow against the dark page. */
const ART_OPACITY = { light: 0.6, dark: 0.26 } as const;

/**
 * The page behind a tab (owner, 2026-11-24: "implement the theme for all tabs, instead of Home only"): the chosen theme
 * color's soft wash fading into the page, with that theme's wallpaper (roses, lavender, the sea, a sunset, sage leaves)
 * along the top and foot. Fixed behind the scroll, so cards pass over it; it takes no touches and is hidden from
 * VoiceOver. Changing the theme in Settings changes it on every tab.
 */
export function ThemeWallpaper() {
  const theme = useTheme();
  const { accent, wallpaper } = useThemeSettings();
  const scheme = useColorScheme();
  const art = WALLPAPERS[accent];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LinearGradient colors={[theme.primarySoft, theme.background]} locations={[0.3, 1]} style={StyleSheet.absoluteFill} />
      {wallpaper && (
        <Svg width="100%" height="100%" viewBox={`0 0 ${ART_WIDTH} ${ART_HEIGHT}`} preserveAspectRatio="xMidYMid slice" opacity={ART_OPACITY[scheme]}>
          <G>
            {art.top.map((shape, index) => (
              <Art key={index} shape={shape} />
            ))}
          </G>
          <G translateY={BOTTOM_SHIFT}>
            {art.bottom.map((shape, index) => (
              <Art key={index} shape={shape} />
            ))}
          </G>
        </Svg>
      )}
    </View>
  );
}

function Art({ shape }: { shape: ArtShape }) {
  switch (shape.kind) {
    case 'circle':
      return <Circle cx={shape.cx} cy={shape.cy} r={shape.r} fill={shape.fill} fillOpacity={shape.opacity ?? 1} />;
    case 'ellipse':
      return <Ellipse cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} fill={shape.fill} fillOpacity={shape.opacity ?? 1} rotation={shape.rotate} origin={shape.rotate ? `${shape.cx}, ${shape.cy}` : undefined} />;
    case 'stroke':
      return <Path d={shape.d} stroke={shape.stroke} strokeWidth={shape.width} strokeOpacity={shape.opacity ?? 1} strokeLinecap="round" fill="none" />;
    case 'path':
      return shape.rotate ? (
        <G rotation={shape.rotate[0]} origin={`${shape.rotate[1]}, ${shape.rotate[2]}`}>
          <Path d={shape.d} fill={shape.fill} fillOpacity={shape.opacity ?? 1} />
        </G>
      ) : (
        <Path d={shape.d} fill={shape.fill} fillOpacity={shape.opacity ?? 1} />
      );
  }
}
