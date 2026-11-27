import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { LoadMore } from '@/components/ui/load-more';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { SwipeableRow } from '@/components/ui/swipeable-row';
import type { MilestoneRow } from '@/db/schema';
import { Radius, Spacing } from '@/constants/theme';
import { useToday } from '@/hooks/use-today';
import { usePagedList } from '@/hooks/use-paged-list';
import { useTheme } from '@/hooks/use-theme';
import { successFeedback } from '@/lib/haptics';


import { removeMilestone } from '../api/milestones';
import { useAddMilestone, useMilestones } from '../hooks/use-milestones';
import { splitMilestones, type PastMilestone } from '../lib/upcoming';
import { MILESTONE_STRINGS } from '../strings';
import { MilestoneCard } from './milestone-card';

const NONE: readonly never[] = [];

const open = (id: string) => router.push(`/milestones/${id}` as Href);

/** The milestones page: what's coming up (countdowns), then the timeline of what already happened. */
export function MilestonesScreen() {
  const query = useMilestones();
  const { add, locked } = useAddMilestone();
  const now = useToday();
  const [removing, setRemoving] = useState<MilestoneRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const split = query.data && query.data.length > 0 ? splitMilestones(query.data, now) : null;
  // A long story of milestones is drawn a page at a time.
  const pastPages = usePagedList(split?.past ?? NONE);

  if (query.isPending) return <LoadingState />;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} illustration={<Evy pose="sorry" size={120} />} />;

  const rows = query.data;
  if (rows.length === 0) {
    return (
      <Screen contentStyle={styles.grow}>
        <EmptyState
          illustration={<Evy pose="milestone" size={160} />}
          title={MILESTONE_STRINGS.empty.title}
          message={MILESTONE_STRINGS.empty.message}
          action={<Button title={MILESTONE_STRINGS.empty.action} icon="plus" onPress={add} />}
        />
      </Screen>
    );
  }

  const { upcoming, past } = split ?? splitMilestones(rows, now);
  const confirmRemove = async () => {
    if (!removing) return;
    setBusy(true);
    setFailed(false);
    try {
      await removeMilestone(removing.id);
      successFeedback();
      setRemoving(null);
    } catch {
      setFailed(true);
      setRemoving(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen onEndReached={pastPages.more}>
      {failed && <Notice tone="danger" message={MILESTONE_STRINGS.form.errors.removeFailed} />}
      {upcoming.length > 0 && (
        <Section title={MILESTONE_STRINGS.upcoming}>
          <View style={styles.list}>
            {upcoming.map((item) => (
              <SwipeableRow key={`up-${item.milestone.id}`} radius={Radius.card} accessibilityLabel={item.milestone.title} onRemove={() => setRemoving(item.milestone)}>
                <MilestoneCard milestone={item.milestone} variant="upcoming" occurrence={item} now={now} onPress={() => open(item.milestone.id)} />
              </SwipeableRow>
            ))}
          </View>
        </Section>
      )}
      {past.length > 0 && (
        <Section title={MILESTONE_STRINGS.timeline} subtitle={MILESTONE_STRINGS.timelineHint}>
          <MilestoneTimeline items={pastPages.shown} now={now} onOpen={open} onRemove={setRemoving} />
          <LoadMore remaining={pastPages.remaining} onPress={pastPages.more} />
        </Section>
      )}
      <Button title={MILESTONE_STRINGS.add} variant="secondary" icon="plus" locked={locked} onPress={add} />
      <ConfirmationDialog
        visible={removing !== null}
        title={MILESTONE_STRINGS.removeConfirm.title(removing?.title ?? '')}
        message={MILESTONE_STRINGS.removeConfirm.message}
        confirmLabel={MILESTONE_STRINGS.removeConfirm.confirm}
        destructive
        busy={busy}
        onConfirm={() => void confirmRemove()}
        onCancel={() => setRemoving(null)}
      />
    </Screen>
  );
}

type MilestoneTimelineProps = {
  items: readonly PastMilestone[];
  now: Date;
  onOpen: (id: string) => void;
  onRemove: (milestone: MilestoneRow) => void;
};

/** A vertical timeline: a year heading where the year changes, a marker on a thin rail beside each card. */
function MilestoneTimeline({ items, now, onOpen, onRemove }: MilestoneTimelineProps) {
  const theme = useTheme();
  return (
    <View>
      {items.map((item, index) => {
        const year = item.milestone.date.slice(0, 4);
        const newYear = index === 0 || items[index - 1].milestone.date.slice(0, 4) !== year;
        const lastOfYear = index === items.length - 1 || items[index + 1].milestone.date.slice(0, 4) !== year;
        return (
          <View key={item.milestone.id}>
            {newYear && (
              <ThemedText type="section" themeColor="textSecondary" style={styles.year} accessibilityRole="header">
                {year}
              </ThemedText>
            )}
            <View style={[styles.row, !lastOfYear && styles.rowGap]}>
              <View style={styles.rail} importantForAccessibility="no-hide-descendants">
                {!(newYear && lastOfYear) && <View style={[styles.line, { backgroundColor: theme.border }, newYear && styles.lineFromDot, lastOfYear && styles.lineToDot]} />}
                <View style={[styles.dot, { backgroundColor: theme.background, borderColor: theme.primary }]} />
              </View>
              <View style={styles.cardColumn}>
                <SwipeableRow radius={Radius.card} accessibilityLabel={item.milestone.title} onRemove={() => onRemove(item.milestone)}>
                  <MilestoneCard milestone={item.milestone} now={now} onPress={() => onOpen(item.milestone.id)} />
                </SwipeableRow>
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const DOT = 12;
const RAIL = 20;
/** Where the marker sits: level with the middle of a one-line card's glyph. */
const DOT_TOP = Spacing.four + Spacing.one;

const styles = StyleSheet.create({
  grow: {
    flexGrow: 1,
  },
  list: {
    gap: Spacing.two,
  },
  year: {
    marginTop: Spacing.three,
    marginBottom: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  rowGap: {
    paddingBottom: Spacing.two,
  },
  rail: {
    width: RAIL,
    alignItems: 'center',
  },
  line: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth * 2,
  },
  lineFromDot: {
    top: DOT_TOP,
  },
  lineToDot: {
    bottom: undefined,
    height: DOT_TOP,
  },
  dot: {
    marginTop: DOT_TOP - DOT / 2,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
  },
  cardColumn: {
    flex: 1,
  },
});
