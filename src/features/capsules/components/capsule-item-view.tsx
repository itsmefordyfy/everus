import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconButton } from '@/components/ui/icon-button';
import { HeroInk, Radius, Spacing } from '@/constants/theme';
import type { CapsuleItemRow } from '@/db/schema';
import { MediaImage, useLocalMedia } from '@/features/couple';
import { LetterPaper, VoicePlayer, mediaKindOf } from '@/features/notes';

import { CAPSULE_STRINGS } from '../strings';

export type CapsuleItemViewProps = {
  item: CapsuleItemRow;
  /** "From Leo", under the item; left out where everything is the reader's own. */
  byline?: string;
  /** Shows a remove button (my own items in a locked capsule). */
  onRemove?: () => void;
};

/** One thing sealed in: a letter on stationery, a photo, or a voice note. */
export function CapsuleItemView({ item, byline, onRemove }: CapsuleItemViewProps) {
  const media = item.kind === 'letter' ? null : (mediaKindOf(item.media, item.media_remote_path) ?? (item.kind === 'voice' ? 'voice' : 'photo'));
  const voiceUri = useLocalMedia('capsule_items', media === 'voice' ? item.id : null, 'media', item.media ?? item.media_remote_path);
  const remove = onRemove ? (
    <IconButton icon="x" accessibilityLabel={CAPSULE_STRINGS.capsules.removeItem} color="textSecondary" background="backgroundSelected" onPress={onRemove} />
  ) : null;

  if (item.kind === 'letter') {
    return (
      <LetterPaper>
        {remove && <View style={styles.corner}>{remove}</View>}
        <ThemedText type="body" selectable style={remove ? styles.clearCorner : undefined}>
          {item.body}
        </ThemedText>
        {byline && (
          <ThemedText type="date" themeColor="textSecondary" style={styles.byline}>
            {`— ${byline}`}
          </ThemedText>
        )}
      </LetterPaper>
    );
  }

  if (media === 'voice') {
    return (
      <View style={styles.stack}>
        <View style={styles.row}>
          <VoicePlayer uri={voiceUri} style={styles.flex} />
          {remove}
        </View>
        {byline && (
          <ThemedText type="caption" themeColor="textSecondary">
            {byline}
          </ThemedText>
        )}
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      <View>
        <MediaImage table="capsule_items" column="media" rowId={item.id} stored={item.media} style={styles.photo} accessibilityLabel={byline} />
        {onRemove && (
          <IconButton
            icon="x"
            accessibilityLabel={CAPSULE_STRINGS.capsules.removeItem}
            tint={HeroInk.text}
            background="none"
            style={[styles.photoRemove, { backgroundColor: HeroInk.chip }]}
            onPress={onRemove}
          />
        )}
      </View>
      {byline && (
        <ThemedText type="caption" themeColor="textSecondary">
          {byline}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  corner: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    zIndex: 1,
  },
  clearCorner: {
    paddingRight: Spacing.five,
  },
  byline: {
    textAlign: 'right',
  },
  photo: {
    aspectRatio: 4 / 3,
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
  },
  photoRemove: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
  },
});
