import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export type SectionHeaderProps = {
  title: string;
  /** A short line under the title. */
  subtitle?: string;
  /** A text action at the end ("See all"). */
  actionLabel?: string;
  onAction?: () => void;
  /** Another control at the end, after the text action (an add button). */
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** A section's heading (Playfair) with an optional line under it and an action at its end. */
export function SectionHeader({ title, subtitle, actionLabel, onAction, trailing, style }: SectionHeaderProps) {
  return (
    <View style={[styles.header, style]}>
      <View style={styles.text}>
        <ThemedText type="section" accessibilityRole="header">
          {title}
        </ThemedText>
        {subtitle && (
          <ThemedText type="secondary" themeColor="textSecondary">
            {subtitle}
          </ThemedText>
        )}
      </View>
      {((actionLabel && onAction) || trailing) && (
        <View style={styles.actions}>
          {actionLabel && onAction && (
            <Pressable accessibilityRole="button" accessibilityLabel={`${actionLabel}, ${title}`} onPress={onAction} hitSlop={12}>
              <ThemedText type="secondarySemiBold" themeColor="primary">
                {actionLabel}
              </ThemedText>
            </Pressable>
          )}
          {trailing}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wraps, so with large text the action drops under the title instead of running off the edge.
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: Spacing.three,
    rowGap: Spacing.one,
  },
  text: {
    flexShrink: 1,
    gap: Spacing.half,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
});
