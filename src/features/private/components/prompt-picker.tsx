import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { PickerDialog } from '@/components/ui/picker-dialog';
import { IconSize, Spacing } from '@/constants/theme';

import { PROMPT_THEMES, REFLECTION_PROMPTS } from '../content/reflection-prompts';
import { PRIVATE_STRINGS } from '../strings';

export type PromptPickerProps = {
  visible: boolean;
  value: string | null;
  onDone: (promptId: string) => void;
  onCancel: () => void;
};

/** Every reflection prompt by theme; the one tapped is chosen on Done (Cancel keeps the current one). */
export function PromptPicker({ visible, value, onDone, onCancel }: PromptPickerProps) {
  const [picked, setPicked] = useState(value);
  // Each opening starts from the prompt the form shows.
  const [shownFor, setShownFor] = useState(visible);
  if (visible !== shownFor) {
    setShownFor(visible);
    if (visible) setPicked(value);
  }

  return (
    <PickerDialog visible={visible} onCancel={onCancel} onDone={() => (picked ? onDone(picked) : onCancel())}>
      <View style={styles.list}>
        <ThemedText type="section" accessibilityRole="header">
          {PRIVATE_STRINGS.editor.choosePrompt}
        </ThemedText>
        {PROMPT_THEMES.map((theme) => (
          <View key={theme} style={styles.group}>
            <ThemedText type="overline" themeColor="textSecondary" accessibilityRole="header">
              {PRIVATE_STRINGS.promptThemes[theme].toUpperCase()}
            </ThemedText>
            {REFLECTION_PROMPTS.filter((prompt) => prompt.theme === theme).map((prompt) => (
              <ListRow
                key={prompt.id}
                title={prompt.text}
                titleLines={4}
                selected={picked === prompt.id}
                trailing={picked === prompt.id ? <Icon name="check" size={IconSize.medium} color="primary" /> : undefined}
                showChevron={false}
                onPress={() => setPicked(prompt.id)}
                style={styles.row}
              />
            ))}
          </View>
        ))}
      </View>
    </PickerDialog>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.three,
  },
  group: {
    gap: Spacing.one,
  },
  row: {
    paddingHorizontal: 0,
  },
});
