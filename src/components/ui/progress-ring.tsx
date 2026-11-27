import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ProgressRingProps = {
  /** 0 to 1. */
  fraction: number;
  size?: number;
  stroke?: number;
  /** Drawn in the success color once complete. */
  done?: boolean;
  /** Another fill color in place of the accent (a budget close to or over its limit). */
  tint?: ThemeColor;
  /** Read out with the ring ("40% done"). */
  accessibilityLabel: string;
  /** Shown in the middle (a day number, a check). */
  children?: ReactNode;
};

/** A slim circular progress ring (a challenge's completion, a budget spent). */
export function ProgressRing({ fraction, size = 56, stroke = 5, done = false, tint, accessibilityLabel, children }: ProgressRingProps) {
  const theme = useTheme();
  const clamped = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={theme.primarySoft} strokeWidth={stroke} fill="none" />
        {clamped > 0 && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={done ? theme.success : tint ? theme[tint] : theme.primary}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - clamped)}
            // Starts at twelve o'clock.
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </Svg>
      {children && <View style={styles.center}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
