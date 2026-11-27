import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing } from '@/constants/theme';

import { SectionHeader } from './section-header';

export type SectionProps = {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Another control at the end of the header, after the text action (an add button). */
  trailing?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** A titled block of a screen (SectionHeader over its content). */
export function Section({ title, subtitle, actionLabel, onAction, trailing, children, style }: SectionProps) {
  return (
    <View style={[styles.section, style]}>
      <SectionHeader title={title} subtitle={subtitle} actionLabel={actionLabel} onAction={onAction} trailing={trailing} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three - Spacing.one,
  },
});
