import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { MediaImage, useLocalMedia } from '@/features/couple';

import { mediaKindOf } from '../lib/compose';
import { themeOf } from '../lib/themes';
import { NOTES_STRINGS } from '../strings';
import { LetterPaper } from './letter-paper';
import { salutation } from './love-note-card';

export type ArrivalLetterNote = {
  /** The note's row id; null for a sample (nothing to fetch). */
  id: string | null;
  kind: string;
  body: string | null;
  theme: string | null;
  media: string | null;
  media_remote_path: string | null;
  bg_media: string | null;
  bg_media_remote_path: string | null;
};

export type ArrivalLetterProps = {
  note: ArrivalLetterNote;
  /** Who it is from (the signature) and who it is to (the salutation). */
  fromName: string;
  toName: string;
};

/**
 * The letter itself, once its envelope has opened: its stationery, its words, a photo if it came with one and the sender's name
 * (owner, 2026-11-24: "the letter should show on the screen and not go to the love notes screen"). Scrolls if it is long. A voice
 * note only says so; it plays in Letters.
 */
export function ArrivalLetter({ note, fromName, toName }: ArrivalLetterProps) {
  const { height } = useWindowDimensions();
  const media = mediaKindOf(note.media, note.media_remote_path);
  const backgroundUri = useLocalMedia('notes', note.id && (note.bg_media || note.bg_media_remote_path) ? note.id : null, 'bg_media', `${note.bg_media ?? ''}|${note.bg_media_remote_path ?? ''}`);
  return (
    <ScrollView style={{ maxHeight: height * 0.5 }} showsVerticalScrollIndicator={false} bounces={false} accessibilityLabel={NOTES_STRINGS.arrival.letterLabel(fromName)}>
      <LetterPaper spacious theme={themeOf(note.theme)} photoUri={backgroundUri}>
        <ThemedText type="special">{salutation(note.kind as Parameters<typeof salutation>[0], toName)}</ThemedText>
        {note.body ? (
          <ThemedText type="body" selectable>
            {note.body}
          </ThemedText>
        ) : null}
        {media === 'photo' && note.id && <MediaImage table="notes" column="media" rowId={note.id} stored={note.media} style={styles.photo} accessibilityLabel={NOTES_STRINGS.photo} />}
        {media === 'voice' && (
          <ThemedText type="caption" themeColor="textSecondary">
            {NOTES_STRINGS.arrival.voiceInLetters}
          </ThemedText>
        )}
        <ThemedText type="date" themeColor="textSecondary" style={styles.signature}>
          {NOTES_STRINGS.signature(fromName)}
        </ThemedText>
      </LetterPaper>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.card,
    marginTop: Spacing.one,
  },
  signature: {
    textAlign: 'right',
  },
});
