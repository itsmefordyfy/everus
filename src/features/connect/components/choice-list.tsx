import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { SettingsGroup } from '@/components/ui/settings-group';

export type ChoiceListProps = {
  options: readonly string[];
  /** The chosen option's index, or null. */
  value: number | null;
  /** Called on every tap, the chosen one included (a quiz moves on even when the answer stays the same). */
  onPick: (index: number) => void;
  disabled?: boolean;
};

/** A quiz question's options as rows, a check on the chosen one. */
export function ChoiceList({ options, value, onPick, disabled = false }: ChoiceListProps) {
  return (
    <SettingsGroup>
      {options.map((option, index) => {
        const selected = value === index;
        return (
          <View key={option} accessibilityState={{ selected }}>
            <ListRow
              title={option}
              titleLines={3}
              showChevron={false}
              selected={selected}
              onPress={disabled ? undefined : () => onPick(index)}
              trailing={selected ? <Icon name="check" size={18} color="primary" strokeWidth={2.25} /> : null}
            />
          </View>
        );
      })}
    </SettingsGroup>
  );
}
