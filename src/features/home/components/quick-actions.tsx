import { StyleSheet, View } from 'react-native';

import { EvyHead, HEAD_IN_BADGE } from '@/components/evy';
import { ShortcutTile } from '@/components/ui/shortcut-tile';
import { Spacing } from '@/constants/theme';

import { HOME_STRINGS } from '../strings';

const S = HOME_STRINGS.quick;
/** The shortcut tiles' circle (`ShortcutTile`). */
const TILE_CIRCLE = 56;

export type QuickActionsProps = {
  /** Free's memory limit is reached: the tile wears the lock (its tap opens the paywall). */
  memoryLocked?: boolean;
  onAddMemory: () => void;
  onQuestion: () => void;
  onWriteNote: () => void;
  onAskEvy: () => void;
  /** Opens the More sheet (a date, date ideas, money, open-when letters, capsules, milestones, long distance). */
  onMore: () => void;
};

/** Five ways in, one tap each, as Pawfetti's row: a memory, today's question, a note, Evy, and More for the rest. */
export function QuickActions({ memoryLocked = false, onAddMemory, onQuestion, onWriteNote, onAskEvy, onMore }: QuickActionsProps) {
  return (
    <View style={styles.row} accessibilityRole="toolbar" accessibilityLabel={S.title}>
      <ShortcutTile label={S.memory} accessibilityLabel={S.memoryLabel} icon="image" locked={memoryLocked} onPress={onAddMemory} />
      <ShortcutTile label={S.question} accessibilityLabel={S.questionLabel} icon="message-circle-heart" onPress={onQuestion} />
      <ShortcutTile label={S.note} accessibilityLabel={S.noteLabel} icon="notebook-pen" onPress={onWriteNote} />
      {/* Evy's face in place of a glyph, on the tile's usual soft circle and small enough to sit well inside it. */}
      <ShortcutTile label={S.evy} accessibilityLabel={S.evyLabel} illustration={<EvyHead feeling="happy" size={Math.round(TILE_CIRCLE * HEAD_IN_BADGE)} />} onPress={onAskEvy} />
      <ShortcutTile label={S.more} accessibilityLabel={S.moreLabel} icon="ellipsis" onPress={onMore} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
