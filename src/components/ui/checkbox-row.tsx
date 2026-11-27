import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ripple } from './press';

export type CheckboxRowProps = {
  label: string;
  description?: string;
  checked: boolean;
  onToggle: () => void;
  /** Right-aligned content, e.g. a date or an edit button. */
  trailing?: ReactNode;
  disabled?: boolean;
};

/** A tick box row: a label with an optional line under it and something at the end (a bucket-list item, a checklist). */
export function CheckboxRow({ label, description, checked, onToggle, trailing, disabled = false }: CheckboxRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={description ? `${label}, ${description}` : label}
      disabled={disabled}
      onPress={onToggle}
      android_ripple={ripple(theme.ripple)}
      style={({ pressed }) => [styles.row, pressed && process.env.EXPO_OS !== 'android' && { backgroundColor: theme.backgroundSelected }, disabled && styles.disabled]}>
      <View style={[styles.box, checked ? { backgroundColor: theme.primary, borderColor: theme.primary } : { borderColor: theme.textTertiary }]}>{checked && <Icon name="check" size={14} color="onPrimary" strokeWidth={2.5} />}</View>
      <View style={styles.text}>
        <ThemedText type="body">{label}</ThemedText>
        {description && (
          <ThemedText type="caption" themeColor="textSecondary">
            {description}
          </ThemedText>
        )}
      </View>
      {trailing}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouchSize + 4,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: Radius.small - 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
  },
  disabled: {
    opacity: 0.5,
  },
});
