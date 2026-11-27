import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

import { SegmentedControl } from './segmented-control';
import { UI_STRINGS } from './strings';

export type SharingChoiceProps = {
  /** True: shared with the partner. */
  shared: boolean;
  onChange: (shared: boolean) => void;
  /** The partner's name when connected (or known); null otherwise. */
  partnerName: string | null;
  /** Only the person who added the item may change this; others see it read-only. */
  locked?: boolean;
};

const S = UI_STRINGS.sharing;

/**
 * The one "Shared with <partner> / Only me" choice used by memories, milestones, plans and albums, with a line saying what
 * each means. Solid and the same on iOS and Android.
 */
export function SharingChoice({ shared, onChange, partnerName, locked = false }: SharingChoiceProps) {
  return (
    <View style={styles.box}>
      <SegmentedControl<'shared' | 'mine'>
        accessibilityLabel={S.label}
        value={shared ? 'shared' : 'mine'}
        options={[
          { value: 'shared', label: S.shared(partnerName), icon: 'users-round' },
          { value: 'mine', label: S.mine, icon: 'lock' },
        ]}
        onChange={(value) => {
          if (!locked) onChange(value === 'shared');
        }}
      />
      <ThemedText type="caption" themeColor="textSecondary">
        {locked ? S.locked() : shared ? S.sharedHint(partnerName) : S.mineHint}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: Spacing.two } });
