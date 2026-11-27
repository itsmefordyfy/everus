import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Spacing } from '@/constants/theme';
import { resolveConflict, useConflicts } from '@/features/couple';

import { STORY_STRINGS } from '../strings';

export type ConflictBannerProps = { memoryId: string };

/**
 * "Edited by both of you": the partner's edit of this memory reached the server before this phone's, so theirs shows
 * and mine was set aside (spec: conflicts are never silent). Use my version writes mine again; Keep theirs forgets it.
 */
export function ConflictBanner({ memoryId }: ConflictBannerProps) {
  const conflicts = useConflicts({ table: 'memories', rowId: memoryId });
  const [busy, setBusy] = useState<'mine' | 'theirs' | null>(null);
  const conflict = conflicts.data?.[0];
  if (!conflict) return null;
  const resolve = async (choice: 'mine' | 'theirs') => {
    setBusy(choice);
    try {
      await resolveConflict(conflict.id, choice);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Notice tone="warning">
      <View style={styles.text}>
        <ThemedText type="secondarySemiBold">{STORY_STRINGS.detail.conflictTitle}</ThemedText>
        <ThemedText type="secondary" themeColor="textSecondary">
          {STORY_STRINGS.detail.conflictMessage}
        </ThemedText>
      </View>
      <View style={styles.actions}>
        <Button title={STORY_STRINGS.detail.useMine} size="small" variant="secondary" loading={busy === 'mine'} disabled={busy !== null} onPress={() => void resolve('mine')} />
        <Button title={STORY_STRINGS.detail.keepTheirs} size="small" variant="ghost" loading={busy === 'theirs'} disabled={busy !== null} onPress={() => void resolve('theirs')} />
      </View>
    </Notice>
  );
}

const styles = StyleSheet.create({
  text: {
    gap: Spacing.half,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
