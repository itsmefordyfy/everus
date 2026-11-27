import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { InputHeight, MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import type { IconName } from './icon-set';
import { IconButton } from './icon-button';

export type PickerRowProps = {
  label: string;
  /** The date or time as shown, or null for the placeholder. */
  text: string | null;
  placeholder: string;
  onPress: () => void;
  /** Lets the owner clear it; the label of that button. */
  clearLabel?: string;
  onClear?: () => void;
  error?: string | null;
  hint?: string;
  disabled?: boolean;
  /** No box of its own: a row inside a card that already draws one. */
  bare?: boolean;
  /** Smaller text and padding, label and value still on one line, for two rows side by side (a From and a To). */
  compact?: boolean;
  /** The icon at the end of the box: a calendar for dates, a clock for times, a chevron for a list to pick from. */
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
};

/**
 * The row every date, time and pick-from-a-list field uses, the same on iPhone and Android. Laid out like TextField
 * (2026-11-22, after a screenshot of the old one: the label and a value capsule shared one line inside the box, and
 * a long label pushed the capsule onto a second line, so the box looked lopsided): the label above, then one soft box
 * with the value (or the placeholder) at the start and the field's icon at the end, opening the app's picker. A clear
 * button when the field allows it; the error or hint under it. `bare` and `compact` rows (inside a card, or two side by
 * side) keep the label and value on one line.
 */
export function PickerRow({ label, text, placeholder, onPress, clearLabel, onClear, error, hint, disabled, bare = false, compact = false, icon = 'chevron-down', style }: PickerRowProps) {
  const theme = useTheme();
  if (!bare && !compact) {
    return (
      <View style={[styles.container, style]}>
        <ThemedText type="label" themeColor="textSecondary">
          {label}
        </ThemedText>
        <View style={[styles.box, { backgroundColor: theme.backgroundSelected, borderColor: error ? theme.danger : 'transparent' }, disabled && styles.disabled]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${text ?? placeholder}`} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.boxPress, pressed && styles.pressed]}>
            <ThemedText type="body" themeColor={text ? 'text' : 'textSecondary'} numberOfLines={1} style={styles.boxText}>
              {text ?? placeholder}
            </ThemedText>
            <Icon name={icon} size={18} color="textSecondary" />
          </Pressable>
          {text && clearLabel && onClear && <IconButton icon="x" accessibilityLabel={clearLabel} background="backgroundElement" color="textSecondary" iconSize={16} onPress={onClear} />}
        </View>
        {error ? (
          <ThemedText type="caption" themeColor="danger">
            {error}
          </ThemedText>
        ) : (
          hint && (
            <ThemedText type="caption" themeColor="textSecondary">
              {hint}
            </ThemedText>
          )
        )}
      </View>
    );
  }
  return (
    <View style={[styles.container, style]}>
      <View style={[styles.row, compact && styles.compactRow, bare ? styles.bare : { backgroundColor: theme.backgroundSelected, borderColor: error ? theme.danger : 'transparent' }, disabled && styles.disabled]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${text ?? placeholder}`} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.press, compact && styles.compactPress, pressed && styles.pressed]}>
          {/* The label wraps, and the value drops under it, when large text leaves no room side by side. */}
          <ThemedText type={compact ? 'caption' : 'label'} themeColor="textSecondary" style={styles.label}>
            {label}
          </ThemedText>
          {/* Always a background (transparent while empty): an Android view that gains one later keeps square corners. */}
          {/* An empty bare row has no capsule, so no capsule padding: the placeholder ends at the row's edge like a value's capsule does. */}
          <View style={[styles.value, compact && styles.compactValue, bare && !text && styles.emptyBareValue, { backgroundColor: text ? (bare ? theme.backgroundSelected : theme.backgroundElement) : 'transparent' }]}>
            <ThemedText type={compact ? 'secondarySemiBold' : 'bodySemiBold'} themeColor={text ? 'primaryText' : 'textSecondary'} tabular>
              {text ?? placeholder}
            </ThemedText>
          </View>
        </Pressable>
        {text && clearLabel && onClear && <IconButton icon="x" accessibilityLabel={clearLabel} background="backgroundElement" color="textSecondary" iconSize={16} onPress={onClear} />}
      </View>
      {error ? (
        <ThemedText type="caption" themeColor="danger">
          {error}
        </ThemedText>
      ) : (
        hint && (
          <ThemedText type="caption" themeColor="textSecondary">
            {hint}
          </ThemedText>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one + Spacing.half,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: InputHeight,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
    borderRadius: Radius.input,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  boxPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    minHeight: MinTouchSize,
    paddingRight: Spacing.one,
  },
  boxText: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: InputHeight,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.input,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  bare: {
    borderWidth: 0,
    paddingHorizontal: 0,
  },
  press: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    // A wrapping row packs its line at the top by default: centre it, so the label and the capsule sit in the box's middle.
    alignContent: 'center',
    gap: Spacing.two,
    minHeight: MinTouchSize,
    paddingVertical: Spacing.one,
  },
  label: {
    maxWidth: '100%',
  },
  compactRow: {
    paddingHorizontal: Spacing.two,
  },
  compactPress: {
    gap: Spacing.one,
  },
  compactValue: {
    paddingHorizontal: Spacing.two,
    flexShrink: 0,
  },
  value: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.small,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  emptyBareValue: {
    paddingHorizontal: 0,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.5,
  },
});
