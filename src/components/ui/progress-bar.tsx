import { StyleSheet, View } from 'react-native';

import { Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ProgressBarProps = {
  /** 0 to 1. */
  fraction: number;
  /** "3 of 7 days", read out with the bar. */
  accessibilityLabel: string;
  /** The goal is met: drawn in the success color. */
  done?: boolean;
  /** Another fill color in place of the accent. */
  tint?: ThemeColor;
};

const HEIGHT = 8;

/** A slim progress bar toward something the couple chose (a challenge's days, a savings goal). */
export function ProgressBar({ fraction, accessibilityLabel, done = false, tint }: ProgressBarProps) {
  const theme = useTheme();
  const clamped = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel} accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }} style={[styles.track, { backgroundColor: theme.primarySoft }]}>
      <View style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: tint ? theme[tint] : done ? theme.success : theme.primary }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: HEIGHT,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  fill: {
    height: HEIGHT,
    borderRadius: Radius.pill,
  },
});
