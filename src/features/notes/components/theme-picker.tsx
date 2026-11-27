import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { ripple } from '@/components/ui/press';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { EVENT_THEMES, EVERYDAY_THEMES, type LetterThemeId } from '../lib/themes';
import { NOTES_STRINGS } from '../strings';
import { LetterBackground } from './letter-background';

export type ThemePickerProps = {
  value: LetterThemeId;
  onChange: (theme: LetterThemeId) => void;
};

const S = NOTES_STRINGS.themes;
const SWATCH_WIDTH = 64;
const SWATCH_HEIGHT = 80;

/**
 * The letter's stationery: a row of small sheets, each showing its theme, that scrolls sideways; the letter below
 * changes as one is picked (the live preview). Plain paper first.
 */
export function ThemePicker({ value, onChange }: ThemePickerProps) {
  const theme = useTheme();
  const row = (ids: readonly LetterThemeId[], label: string) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {ids.map((id) => {
        const chosen = id === value;
        return (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ selected: chosen }}
            accessibilityLabel={S.names[id]}
            android_ripple={ripple(theme.ripple)}
            onPress={() => {
              tapFeedback();
              onChange(id);
            }}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
            <View style={[styles.swatch, { backgroundColor: theme.backgroundElement, borderColor: chosen ? theme.primary : theme.border, borderWidth: chosen ? 2 : StyleSheet.hairlineWidth }]}>
              {/* The letter as it will look: the pattern on the paper itself, a soft wash, a couple of lines of writing. */}
              <LetterBackground theme={id} radius={Radius.small} scale={0.55} />
              {id !== 'plain' && <View pointerEvents="none" style={[styles.wash, { backgroundColor: theme.backgroundElement }]} />}
              <View style={styles.sheet}>
                <View style={[styles.line, { backgroundColor: theme.textTertiary }]} />
                <View style={[styles.line, { backgroundColor: theme.textTertiary }]} />
                <View style={[styles.line, styles.lineShort, { backgroundColor: theme.textTertiary }]} />
              </View>
              {chosen && (
                <View style={[styles.check, { backgroundColor: theme.primary }]}>
                  <Icon name="check" size={12} tint={theme.onPrimary} strokeWidth={3} />
                </View>
              )}
            </View>
            <ThemedText type="caption" themeColor={chosen ? 'primary' : 'textSecondary'} numberOfLines={1}>
              {S.names[id]}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
  return (
    <View style={styles.container}>
      <ThemedText type="secondary" themeColor="textSecondary">
        {S.label}
      </ThemedText>
      {row(EVERYDAY_THEMES, S.label)}
      {/* Christmas, Valentine's, an anniversary, Halloween and more: their own row so the everyday sheets stay short. */}
      <ThemedText type="secondary" themeColor="textSecondary" style={styles.eventsLabel}>
        {S.eventsLabel}
      </ThemedText>
      {row(EVENT_THEMES, S.eventsLabel)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  eventsLabel: {
    marginTop: Spacing.one,
  },
  row: {
    gap: Spacing.two,
    paddingVertical: Spacing.half,
  },
  item: {
    width: SWATCH_WIDTH + Spacing.two,
    minHeight: MinTouchSize,
    alignItems: 'center',
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
  swatch: {
    width: SWATCH_WIDTH,
    height: SWATCH_HEIGHT,
    borderRadius: Radius.small,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wash: {
    ...StyleSheet.absoluteFill,
    opacity: 0.5,
  },
  sheet: {
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.three,
    gap: Spacing.one + Spacing.half,
    justifyContent: 'center',
  },
  line: {
    height: 2,
    borderRadius: 1,
  },
  lineShort: {
    width: '60%',
  },
  check: {
    position: 'absolute',
    top: Spacing.one,
    right: Spacing.one,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
