import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';

import { SUBSCRIPTION_STRINGS as S } from '../strings';

export type ProNoteProps = {
  /** The words; "Part of EverUs Pro" by default. */
  text?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * One quiet line with a small lock, for a control that is part of EverUs Pro (under a toggle's label, a form's section,
 * a list of actions). It tells; the control itself opens the paywall. Replaces a "Pro" pill squeezed beside a toggle.
 */
export function ProNote({ text = S.locked, style }: ProNoteProps) {
  return (
    <View style={[styles.row, style]} accessible accessibilityLabel={text}>
      <Icon name="lock" size={12} color="textSecondary" strokeWidth={2.25} />
      <ThemedText type="caption" themeColor="textSecondary" style={styles.text}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  text: {
    flexShrink: 1,
  },
});
