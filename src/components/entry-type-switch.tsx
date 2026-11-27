import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Spacing } from '@/constants/theme';

export type EntryType = 'memory' | 'milestone';

/** What goes across when the person switches: the title they typed and the day they picked (either may be missing). */
export type EntryCarry = { title: string | null; date: string | null };

export type EntryTypeSwitchProps = {
  /** Which of the two the form in front is. */
  value: EntryType;
  /** The person chose the other one: the form hands over to the other form, carrying what was typed. */
  onChange: (next: EntryType) => void;
};

/**
 * "What are you adding?" at the top of the new memory and new milestone forms (owner, 2026-11-24: "just give the user the
 * choice if it's for a milestone or a memory"): a memory is something that happened, a milestone is a special day that can be
 * ahead of you, repeat every year and remind you. The same choice in both forms, so it is one thing to add with a choice, not two
 * places to look for. Never shown when editing (a saved item stays what it is). The switch itself does no navigation: the
 * screen that hosts both forms swaps them inside the same sheet (`features/new-entry`), so no new sheet opens.
 */
export function EntryTypeSwitch({ value, onChange }: EntryTypeSwitchProps) {
  return (
    <View style={styles.container}>
      <SegmentedControl<EntryType>
        accessibilityLabel="What are you adding?"
        value={value}
        onChange={(next) => next !== value && onChange(next)}
        options={[
          { value: 'memory', label: 'A memory', icon: 'image' },
          { value: 'milestone', label: 'A milestone', icon: 'calendar-heart' },
        ]}
      />
      <ThemedText type="caption" themeColor="textSecondary">
        {value === 'memory' ? 'Something that happened, with photos and words.' : 'A special day, even one still ahead: it can repeat every year and remind you.'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
});
