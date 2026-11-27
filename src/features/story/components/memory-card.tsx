import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { PrivateBadge } from '@/components/ui/private-badge';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { UI_STRINGS } from '@/components/ui/strings';
import { HeroInk, PhotoScrim, Radius, Spacing } from '@/constants/theme';
import { useViewport } from '@/hooks/use-viewport';
import { formatDate } from '@/lib/calendar';

import type { StoryPerson } from '../hooks/use-story';
import { formatDuration, pictureAspect } from '../lib/format';
import type { MemorySummary } from '../lib/types';
import { STORY_STRINGS } from '../strings';
import { MemoryPicture } from './memory-picture';

export type MemoryCardProps = {
  memory: MemorySummary;
  /** Who added it (an avatar and their name), when known. */
  author?: StoryPerson | null;
  onPress: () => void;
  /**
   * `timeline`: the photo at its own shape over the title, date, place, caption and who added it.
   * `compact`: a portrait photo card with the title and date on a scrim (Home's recent memories, a carousel).
   */
  variant?: 'timeline' | 'compact';
  /** A fixed photo shape (width / height) instead of the photo's own: two cards side by side then line up. */
  pictureRatio?: number;
  style?: StyleProp<ViewStyle>;
};

const AVATAR = 22;
/**
 * The timeline photo keeps its own shape until it would take more than this share of the screen's height, then keeps
 * the card's full width and is cropped like a cover. On a wide, short screen (the open iPhone Duo, an iPad on its side)
 * a portrait photo was taller than the screen, so the title under it was out of sight. Phones held upright never reach it.
 */
const PICTURE_MAX_SHARE = 0.55;

function Pill({ icon, label, filled = false }: { icon: IconName; label?: string; filled?: boolean }) {
  return (
    <View style={styles.pill}>
      <Icon name={icon} size={12} tint={HeroInk.text} filled={filled} strokeWidth={2} />
      {label ? (
        <ThemedText type="caption" style={styles.pillText} tabular>
          {label}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** The pills over a memory's photo: a video's length, how many pictures, a favorite's heart. */
function Badges({ memory }: { memory: MemorySummary }) {
  const items = memory.photoCount + memory.videoCount;
  const video = memory.cover?.kind === 'video';
  return (
    <View style={styles.badges} pointerEvents="none">
      {video && <Pill icon="play" label={formatDuration(memory.cover?.durationMs) || undefined} filled />}
      {items > 1 && <Pill icon="images" label={String(items)} />}
      {memory.isFavorite && <Pill icon="heart" filled />}
      {memory.isPrivate && <Pill icon="lock" />}
    </View>
  );
}

const dateLine = (memory: MemorySummary) => [formatDate(memory.happenedOn, { month: 'long' }), memory.placeName?.trim()].filter(Boolean).join(' · ');

/** The accessible summary of a card: title, date and place, what's in it. */
function cardLabel(memory: MemorySummary, author?: StoryPerson | null): string {
  return [
    memory.title,
    dateLine(memory),
    memory.isFavorite ? STORY_STRINGS.card.favorite : null,
    memory.isPrivate ? UI_STRINGS.sharing.badgeLabel : null,
    memory.videoCount > 0 ? STORY_STRINGS.card.video : null,
    memory.photoCount > 1 ? STORY_STRINGS.card.photos(memory.photoCount) : null,
    author ? STORY_STRINGS.card.addedBy(author.name) : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** A memory, photo first: the brief's MemoryCard. Also used by Home (`variant="compact"`). */
export function MemoryCard({ memory, author, onPress, variant = 'timeline', pictureRatio, style }: MemoryCardProps) {
  const { height: viewportHeight } = useViewport();
  const [pictureWidth, setPictureWidth] = useState(0);
  const aspect = pictureRatio ?? pictureAspect(memory.cover?.width, memory.cover?.height);
  const pictureSize = pictureWidth ? { height: Math.min(pictureWidth / aspect, viewportHeight * PICTURE_MAX_SHARE) } : { aspectRatio: aspect };
  if (variant === 'compact') {
    return (
      <Card shape="hero" padded={false} onPress={onPress} accessibilityLabel={cardLabel(memory, author)} style={[styles.card, style]}>
        <MemoryPicture cover={memory.cover} thumb style={styles.compactPhoto} />
        <LinearGradient colors={[...PhotoScrim.colors]} locations={[...PhotoScrim.locations]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <Badges memory={memory} />
        <View style={styles.compactText} pointerEvents="none">
          <ThemedText type="cardTitle" style={styles.heroInk} numberOfLines={2}>
            {memory.title}
          </ThemedText>
          <ThemedText type="date" style={styles.heroMuted} numberOfLines={1}>
            {formatDate(memory.happenedOn, { month: 'long' })}
          </ThemedText>
        </View>
      </Card>
    );
  }

  const hasPicture = !!memory.cover;
  const place = memory.placeName?.trim();
  return (
    <Card shape="hero" padded={false} onPress={onPress} accessibilityLabel={cardLabel(memory, author)} style={[styles.card, style]}>
      {hasPicture && (
        <View onLayout={(event) => setPictureWidth(event.nativeEvent.layout.width)}>
          <MemoryPicture cover={memory.cover} thumb style={pictureSize} />
          <Badges memory={memory} />
        </View>
      )}
      <View style={styles.body}>
        <ThemedText type="section" numberOfLines={2}>
          {memory.title}
        </ThemedText>
        <View style={styles.meta}>
          <ThemedText type="date" themeColor="primaryText" numberOfLines={1}>
            {formatDate(memory.happenedOn, { month: 'long' })}
          </ThemedText>
          {place ? (
            <View style={styles.place}>
              <Icon name="map-pin" size={14} color="textSecondary" />
              <ThemedText type="secondary" themeColor="textSecondary" numberOfLines={1} style={styles.placeText}>
                {place}
              </ThemedText>
            </View>
          ) : null}
        </View>
        {memory.caption?.trim() ? (
          <ThemedText type="body" themeColor="textSecondary" numberOfLines={hasPicture ? 2 : 4}>
            {memory.caption.trim()}
          </ThemedText>
        ) : null}
        {!hasPicture && memory.isFavorite && <Icon name="heart" size={16} color="primary" filled />}
        {!hasPicture && memory.isPrivate && <PrivateBadge />}
        {author ? (
          <View style={styles.author}>
            <ProfileAvatar name={author.name} uri={author.photoUri} size={AVATAR} accessibilityLabel="" />
            <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
              {STORY_STRINGS.card.addedBy(author.name)}
            </ThemedText>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
  },
  body: {
    padding: Spacing.three,
    gap: Spacing.one,
  },
  meta: {
    gap: Spacing.half,
  },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  placeText: {
    flexShrink: 1,
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  badges: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    gap: Spacing.one,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 24,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
    backgroundColor: HeroInk.chip,
  },
  pillText: {
    color: HeroInk.text,
  },
  compactPhoto: {
    aspectRatio: 4 / 5,
  },
  compactText: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    bottom: Spacing.three,
    gap: Spacing.half,
  },
  heroInk: {
    color: HeroInk.text,
  },
  heroMuted: {
    color: HeroInk.muted,
  },
});
