import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ACCENT_NAMES, ACCENTS, MinTouchSize, Spacing, type AccentName } from '@/constants/theme';
import type { AppearanceMode } from '@/constants/theme-settings';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { Icon } from './icon';
import { SegmentedControl } from './segmented-control';
import { UI_STRINGS } from './strings';

export type ThemeSelectorProps = {
  appearance: AppearanceMode;
  onAppearanceChange: (appearance: AppearanceMode) => void;
  /** The chosen theme color; leave out (with its handler) to show only the appearance switch. */
  accent?: AccentName;
  onAccentChange?: (accent: AccentName) => void;
  /** Theme colors this couple can't use yet (Plus): drawn with a lock; a tap goes to `onLockedAccentPress` (the paywall). */
  lockedAccents?: readonly AccentName[];
  onLockedAccentPress?: (accent: AccentName) => void;
  style?: StyleProp<ViewStyle>;
};

const SWATCH = MinTouchSize;

/**
 * Appearance (System, Light, Dark) as a segmented control, and the theme colors as swatches under it. The values come
 * in as props (the Us screen reads and writes the persisted settings), so the selector touches no store.
 */
export function ThemeSelector({ appearance, onAppearanceChange, accent, onAccentChange, lockedAccents = [], onLockedAccentPress, style }: ThemeSelectorProps) {
  const scheme = useColorScheme();
  return (
    <View style={[styles.container, style]}>
      <SegmentedControl
        accessibilityLabel={UI_STRINGS.appearance}
        value={appearance}
        onChange={onAppearanceChange}
        options={[
          { value: 'system', label: UI_STRINGS.appearanceSystem, icon: 'smartphone' },
          { value: 'light', label: UI_STRINGS.appearanceLight, icon: 'sun' },
          { value: 'dark', label: UI_STRINGS.appearanceDark, icon: 'moon' },
        ]}
      />
      {accent && onAccentChange && (
        <View accessibilityRole="radiogroup" accessibilityLabel={UI_STRINGS.themeColor} style={styles.swatches}>
          {ACCENT_NAMES.map((name) => {
            const selected = name === accent;
            const locked = lockedAccents.includes(name);
            const colors = ACCENTS[name][scheme];
            const label = UI_STRINGS.accents[name];
            return (
              <Pressable
                key={name}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={locked ? `${label}, ${UI_STRINGS.locked}` : label}
                onPress={() => {
                  if (locked) onLockedAccentPress?.(name);
                  else if (!selected) onAccentChange(name);
                }}
                style={({ pressed }) => [styles.swatchItem, pressed && styles.pressed]}>
                {/* The ring in the swatch's own color marks the chosen one; a check inside says it without color. */}
                <View style={[styles.ring, { borderColor: selected ? colors.primary : 'transparent' }]}>
                  <View style={[styles.swatch, { backgroundColor: colors.primary }]}>
                    {selected && <Icon name="check" size={18} tint={colors.onPrimary} strokeWidth={2.5} />}
                    {locked && !selected && <Icon name="lock" size={14} tint={colors.onPrimary} />}
                  </View>
                </View>
                <ThemedText type="caption" themeColor={selected ? 'text' : 'textSecondary'} numberOfLines={1}>
                  {label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  swatches: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  swatchItem: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
  },
  ring: {
    width: SWATCH + 8,
    height: SWATCH + 8,
    borderRadius: (SWATCH + 8) / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
