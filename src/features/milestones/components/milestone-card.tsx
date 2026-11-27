import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PrivateBadge } from '@/components/ui/private-badge';
import { isPrivate } from '@/lib/sharing';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import type { MilestoneRow } from '@/db/schema';
import { MediaImage } from '@/features/couple';
import { IconTileSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/calendar';
import { togetherParts, type YearlyOccurrence } from '@/lib/dates';

import { KIND_ICONS, kindOf } from '../lib/kinds';
import { occurrenceOf } from '../lib/upcoming';
import { MILESTONE_STRINGS } from '../strings';

export type MilestoneCardProps = {
  milestone: MilestoneRow;
  /**
   * `upcoming`: its next day with a countdown ("in 42 days", "Today"). `timeline` (default): the day it happened, in
   * Playfair italic, and how long ago (a marker in Our Story's timeline and the milestones timeline).
   */
  variant?: 'upcoming' | 'timeline';
  /** Today, for the countdown and "years ago"; now by default. */
  now?: Date;
  /** The occurrence when the caller already has it (saves working it out twice). */
  occurrence?: YearlyOccurrence | null;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

const longDay = (day: string) => formatDate(day, { month: 'long' });
const dayOfYear = (day: string) => formatDate(day, { weekday: 'short', month: 'long', year: undefined });

/** One milestone as a quiet card: its kind's glyph, the title, the day in Playfair italic, and when. */
export function MilestoneCard({ milestone, variant = 'timeline', now, occurrence, onPress, style }: MilestoneCardProps) {
  const theme = useTheme();
  const today = now ?? new Date();
  const kind = kindOf(milestone.kind);
  const upcoming = variant === 'upcoming';
  const next = upcoming ? (occurrence !== undefined ? occurrence : occurrenceOf(milestone, today)) : null;
  const isToday = next?.inDays === 0;

  const when = upcoming && next ? dayOfYear(next.date) : longDay(milestone.date);
  const countdown = next ? MILESTONE_STRINGS.countdown(next.inDays) : null;
  const years = next ? MILESTONE_STRINGS.yearsOn(next.years) : null;
  const ago = !upcoming ? MILESTONE_STRINGS.yearsAgo(togetherParts(milestone.date, today).years) : null;

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={MILESTONE_STRINGS.accessibilityRow(milestone.title, when, countdown ?? ago)}
      tone={isToday ? 'primarySoft' : 'backgroundElement'}
      style={[styles.card, style]}>
      {milestone.photo || milestone.photo_remote_path ? (
        // Its own photo in place of the kind's glyph, in the same round tile (the partner's is fetched on first show).
        <View style={styles.photo}>
          <MediaImage table="milestones" column="photo" rowId={milestone.id} stored={milestone.photo} style={StyleSheet.absoluteFill} />
        </View>
      ) : (
        <IconTile icon={KIND_ICONS[kind]} background={isToday ? 'backgroundElement' : 'primarySoft'} />
      )}
      <View style={styles.text}>
        <ThemedText type="cardTitle" numberOfLines={2}>
          {milestone.title}
        </ThemedText>
        {isPrivate(milestone) && <PrivateBadge />}
        <ThemedText type="date" themeColor="textSecondary" numberOfLines={1}>
          {when}
        </ThemedText>
        {milestone.repeats_yearly === 1 && !upcoming && (
          <View style={styles.yearly}>
            <Icon name="rotate-ccw" size={12} color="textTertiary" />
            <ThemedText type="caption" themeColor="textSecondary">
              {MILESTONE_STRINGS.yearly}
            </ThemedText>
          </View>
        )}
      </View>
      <View style={styles.end}>
        {upcoming ? (
          <>
            <View style={[styles.pill, { backgroundColor: isToday ? theme.primary : theme.backgroundSelected }]}>
              <ThemedText type="caption" style={{ color: isToday ? theme.onPrimary : theme.text }} tabular>
                {countdown}
              </ThemedText>
            </View>
            {years && (
              <ThemedText type="caption" themeColor="textSecondary" tabular>
                {years}
              </ThemedText>
            )}
          </>
        ) : (
          <ThemedText type="caption" themeColor="textSecondary" tabular>
            {ago}
          </ThemedText>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  photo: {
    width: IconTileSize,
    height: IconTileSize,
    borderRadius: IconTileSize / 2,
    overflow: 'hidden',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  yearly: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  end: {
    alignItems: 'flex-end',
    gap: Spacing.one,
  },
  pill: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
});
