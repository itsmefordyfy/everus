import type { ReactElement } from 'react';
import { FlatList, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import type { MilestoneRow } from '@/db/schema';
import { MilestoneCard } from '@/features/milestones';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/calendar';

import type { StoryPerson } from '../hooks/use-story';
import { monthStart, pairMemories, type TimelineBlock, type TimelineRow } from '../lib/timeline';
import { STORY_STRINGS } from '../strings';
import { MemoryCard } from './memory-card';

export type MemoryTimelineProps = {
  /** Milestones are whole `milestones` rows, shown with the milestones feature's own card. */
  rows: readonly TimelineRow<MilestoneRow>[];
  /** Names and photos for "Added by"; leave empty to show no author (a phone used alone). */
  people?: ReadonlyMap<string, StoryPerson>;
  onOpenMemory: (memoryId: string) => void;
  onOpenMilestone?: (milestoneId: string) => void;
  ListHeaderComponent?: ReactElement;
  ListEmptyComponent?: ReactElement;
  ListFooterComponent?: ReactElement;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** Called when the list is scrolled (e.g. to dismiss the keyboard of a search field in the header). */
  onScrollBeginDrag?: () => void;
  /** A wide screen (iPad, the open iPhone Duo): memories two to a row, photos at one shape so each pair lines up. */
  wide?: boolean;
};

/** Paired cards share one photo shape, so a portrait and a landscape photo side by side end at the same line. */
const PAIR_PICTURE_RATIO = 4 / 3;

const RAIL = 20;
const DOT = 9;
/** Where the dot sits on a row: level with the top of the card's photo, a little in. */
const DOT_TOP = Spacing.four;

const monthLabel = (month: string) => formatDate(monthStart(month), { day: undefined, month: 'long', year: 'numeric' });

/**
 * The brief's MemoryTimeline: the story as a vertical rail, month headings in Playfair italic, memory cards photo first
 * and milestone markers inline. Virtualized (FlatList), so a long story scrolls smoothly.
 */
export function MemoryTimeline({ rows, people, onOpenMemory, onOpenMilestone, ListHeaderComponent, ListEmptyComponent, ListFooterComponent, contentContainerStyle, onScrollBeginDrag, wide = false }: MemoryTimelineProps) {
  const theme = useTheme();

  type Item = TimelineBlock<MilestoneRow> | TimelineRow<MilestoneRow>;
  const blocks: readonly Item[] = wide ? pairMemories(rows) : rows;

  const renderItem = ({ item }: { item: Item }) => {
    if (item.type === 'month') {
      const count = STORY_STRINGS.monthCount(item.count);
      return (
        <View style={styles.month} accessibilityRole="header">
          <ThemedText type="special" style={styles.monthLabel}>
            {monthLabel(item.month)}
          </ThemedText>
          {count ? (
            <ThemedText type="caption" themeColor="textSecondary" tabular>
              {count}
            </ThemedText>
          ) : null}
        </View>
      );
    }
    const milestone = item.type === 'milestone';
    return (
      <View style={styles.row}>
        <View style={styles.rail} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <View style={[styles.line, item.lastInMonth ? styles.lineEnd : styles.lineFull, { backgroundColor: theme.border }]} />
          <View style={[styles.dot, milestone ? { backgroundColor: theme.primary, borderColor: theme.primary } : { backgroundColor: theme.background, borderColor: theme.dustyPink }]} />
        </View>
        <View style={styles.content}>
          {item.type === 'pair' ? (
            <View style={styles.pair}>
              {item.memories.map((memory) => (
                <MemoryCard
                  key={memory.id}
                  memory={memory}
                  author={memory.addedBy ? people?.get(memory.addedBy) : null}
                  onPress={() => onOpenMemory(memory.id)}
                  pictureRatio={PAIR_PICTURE_RATIO}
                  style={styles.pairCard}
                />
              ))}
              {/* A month's odd memory keeps half the width, as in the albums grid. */}
              {item.memories.length === 1 && <View style={styles.pairCard} />}
            </View>
          ) : item.type === 'memory' ? (
            <MemoryCard memory={item.memory} author={item.memory.addedBy ? people?.get(item.memory.addedBy) : null} onPress={() => onOpenMemory(item.memory.id)} />
          ) : (
            <MilestoneCard milestone={item.milestone} variant="timeline" onPress={onOpenMilestone ? () => onOpenMilestone(item.milestone.id) : undefined} />
          )}
        </View>
      </View>
    );
  };

  return (
    <FlatList
      data={blocks}
      keyExtractor={(row) => row.key}
      renderItem={renderItem}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={ListEmptyComponent}
      ListFooterComponent={ListFooterComponent}
      contentContainerStyle={contentContainerStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onScrollBeginDrag={onScrollBeginDrag}
      initialNumToRender={6}
      windowSize={9}
      removeClippedSubviews={process.env.EXPO_OS === 'android'}
    />
  );
}

const styles = StyleSheet.create({
  month: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
  },
  monthLabel: {
    flexShrink: 1,
  },
  row: {
    flexDirection: 'row',
  },
  rail: {
    width: RAIL,
    alignItems: 'center',
  },
  line: {
    position: 'absolute',
    top: 0,
    width: 1.5,
    borderRadius: Radius.pill,
  },
  lineFull: {
    bottom: 0,
  },
  // The month's last row: the rail ends at its dot.
  lineEnd: {
    height: DOT_TOP + DOT / 2,
  },
  dot: {
    marginTop: DOT_TOP,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
  },
  pair: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  pairCard: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingLeft: Spacing.two,
    paddingBottom: Spacing.four,
  },
});
