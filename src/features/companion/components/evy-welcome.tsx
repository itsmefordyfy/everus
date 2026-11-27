import { Pressable, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useLandscape } from '@/hooks/use-landscape';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { COMPANION_MODES, type CompanionMode } from '../lib/protocol';
import { companionStrings as strings } from '../strings';
import { MODE_ICONS } from './mode-icons';

export type EvyWelcomeProps = {
  /** My first name, for the greeting. */
  name: string | null;
  /** A question to start with, sent as the first message. */
  onPick: (text: string) => void;
  /** One of the other things Evy can do (a draft, date ideas…): opens that mode's own conversation. */
  onPickMode: (mode: CompanionMode) => void;
  disabled?: boolean;
};

const OTHER_MODES = COMPANION_MODES.filter((mode) => mode !== 'chat');

/**
 * The empty chat, as Pawfetti's Sam: Evy says hi, a few questions to start with one tap away, and under them the other
 * things she can do as small chips (each opens its own short form).
 */
export function EvyWelcome({ name, onPick, onPickMode, disabled = false }: EvyWelcomeProps) {
  const theme = useTheme();
  // A wide, short window (the Duo's open screen) has no room for the tall mascot above the questions.
  const landscape = useLandscape();
  return (
    <View style={styles.container}>
      <View style={styles.hello}>
        <Evy pose="standing" size={landscape ? 88 : 140} />
        <ThemedText type="title" style={styles.center} accessibilityRole="header">
          {strings.welcome.hello(name)}
        </ThemedText>
        <ThemedText type="secondary" themeColor="textSecondary" style={styles.center}>
          {strings.heroLine}
        </ThemedText>
      </View>

      <View style={styles.group}>
        <ThemedText type="label" themeColor="textSecondary" style={styles.label} accessibilityRole="header">
          {strings.welcome.tryAsking}
        </ThemedText>
        {strings.welcome.starters.map((starter) => (
          <Pressable
            key={starter.text}
            accessibilityRole="button"
            disabled={disabled}
            onPress={() => {
              tapFeedback();
              onPick(starter.text);
            }}
            style={({ pressed }) => [styles.prompt, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, pressed && styles.pressed, disabled && styles.disabled]}>
            <View style={[styles.promptIcon, { backgroundColor: theme.primarySoft }]}>
              <Icon name={starter.icon} size={18} color="primary" />
            </View>
            <ThemedText style={styles.promptText}>{starter.text}</ThemedText>
            <Icon name="arrow-up" size={16} color="textSecondary" />
          </Pressable>
        ))}
      </View>

      <View style={styles.group}>
        <ThemedText type="label" themeColor="textSecondary" style={styles.label} accessibilityRole="header">
          {strings.welcome.moreTitle}
        </ThemedText>
        <View style={styles.chips}>
          {OTHER_MODES.map((mode) => (
            <Pressable
              key={mode}
              accessibilityRole="button"
              accessibilityLabel={`${strings.modes[mode].title}. ${strings.modes[mode].subtitle}`}
              disabled={disabled}
              onPress={() => {
                tapFeedback();
                onPickMode(mode);
              }}
              style={({ pressed }) => [styles.chip, { backgroundColor: theme.primarySoft }, pressed && styles.pressed, disabled && styles.disabled]}>
              <Icon name={MODE_ICONS[mode]} size={16} color="primary" />
              <ThemedText type="label" themeColor="primary">
                {strings.modes[mode].title}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
    paddingTop: Spacing.three,
  },
  hello: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
  group: {
    gap: Spacing.two,
  },
  label: {
    paddingHorizontal: Spacing.one,
  },
  prompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouchSize + 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  promptIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptText: {
    flex: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
    minHeight: MinTouchSize,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.5,
  },
});
