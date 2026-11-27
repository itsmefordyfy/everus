import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { ripple, showsPressed } from '@/components/ui/press';
import { IconSize, MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { MOOD_LEVELS, type MoodLevel } from '../lib/moods';
import { PRIVATE_STRINGS } from '../strings';

export type MoodScaleProps = {
  value: MoodLevel | null;
  onChange: (level: MoodLevel) => void;
  /** Tapping the chosen level again clears it (an entry's optional mood). */
  onClear?: () => void;
  /** What the five choices are about, for screen readers. */
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
};

const CIRCLE = 48;

/** Five soft weather glyphs from heavy to bright, each with its word: a calm scale, not a row of faces. */
export function MoodScale({ value, onChange, onClear, accessibilityLabel, style }: MoodScaleProps) {
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={[styles.row, style]}>
      {MOOD_LEVELS.map(({ level, icon }) => {
        const selected = value === level;
        const word = PRIVATE_STRINGS.mood.levels[level];
        return (
          <Pressable
            key={level}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={word}
            onPress={() => {
              tapFeedback();
              if (selected && onClear) onClear();
              else onChange(level);
            }}
            android_ripple={ripple(theme.ripple, true)}
            style={({ pressed }) => [styles.option, showsPressed(pressed) && styles.pressed]}>
            <View style={[styles.circle, { backgroundColor: selected ? theme.primary : theme.primarySoft }]}>
              <Icon name={icon} size={IconSize.large} tint={selected ? theme.onPrimary : theme.primaryText} />
            </View>
            <ThemedText type="caption" themeColor={selected ? 'primary' : 'textSecondary'} numberOfLines={1}>
              {word}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.one,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: MinTouchSize,
    paddingVertical: Spacing.one,
    borderRadius: Radius.medium,
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
