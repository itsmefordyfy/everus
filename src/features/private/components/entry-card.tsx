import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { IconSize, Spacing } from '@/constants/theme';
import type { JournalEntryRow, JournalKind } from '@/db/schema';
import { formatDate } from '@/lib/calendar';
import { localDay } from '@/lib/dates';

import { entryExcerpt, entryTitle } from '../lib/entries';
import { isMoodLevel, moodIcon } from '../lib/moods';
import { PRIVATE_STRINGS } from '../strings';

/** Each kind's glyph, the same in the tiles, the filters and the list. */
export const KIND_ICONS: Record<JournalKind, IconName> = {
  entry: 'notebook-pen',
  gratitude: 'flower-2',
  reflection: 'sparkles',
  note: 'sticky-note',
};

export type EntryCardProps = {
  entry: JournalEntryRow;
  onPress: () => void;
};

/** One page in the list: its kind, title (or prompt), a line of its words, the day it was written and its mood. */
export function EntryCard({ entry, onPress }: EntryCardProps) {
  const title = entryTitle(entry);
  const excerpt = entryExcerpt(entry);
  const day = formatDate(localDay(new Date(entry.created_at)), { weekday: 'short', year: undefined });
  const mood = isMoodLevel(entry.mood) ? entry.mood : null;
  const moodWord = mood ? PRIVATE_STRINGS.mood.levels[mood] : null;
  const showExcerpt = !!excerpt && !excerpt.startsWith(title);
  const label = [PRIVATE_STRINGS.kinds[entry.kind], title, showExcerpt ? excerpt : null, day, moodWord && PRIVATE_STRINGS.entries.moodLabel(moodWord)].filter(Boolean).join(', ');

  return (
    <Card onPress={onPress} accessibilityLabel={label} style={styles.card}>
      <IconTile icon={KIND_ICONS[entry.kind]} />
      <View style={styles.text}>
        <ThemedText type="cardTitle" numberOfLines={2}>
          {title}
        </ThemedText>
        {showExcerpt && (
          <ThemedText type="secondary" themeColor="textSecondary" numberOfLines={2}>
            {excerpt}
          </ThemedText>
        )}
        <View style={styles.meta}>
          <ThemedText type="caption" themeColor="textSecondary">
            {day}
          </ThemedText>
          {mood && <Icon name={moodIcon(mood)} size={IconSize.small} color="textSecondary" />}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.half,
  },
});
