import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import type { NoteRow } from '@/db/schema';
import { Spacing } from '@/constants/theme';
import { useLocalMedia } from '@/features/couple';

import { mediaKindOf } from '../lib/compose';
import { letterDate, letterDateTime } from '../lib/format';
import type { NoteBox } from '../lib/inbox';
import { themeOf } from '../lib/themes';
import { NOTES_STRINGS } from '../strings';
import { LetterPaper } from './letter-paper';
import { WaxSeal } from './wax-seal';

export type LoveNoteCardProps = {
  note: Pick<NoteRow, 'id' | 'kind' | 'body' | 'media' | 'media_remote_path' | 'deliver_at' | 'created_at'> & { theme?: string | null; bg_media?: string | null; bg_media_remote_path?: string | null };
  box: NoteBox;
  /** The writer's and the reader's names as this phone shows them. */
  fromName: string;
  toName: string;
  unread?: boolean;
  /** The reactions this note got (either person's), shown beside its date. */
  reactions?: readonly string[];
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

const S = NOTES_STRINGS;

/** The salutation a note opens with: "Dear Leo," or the quick kind's own greeting. */
export function salutation(kind: NoteRow['kind'], toName: string): string {
  if (kind === 'good_morning') return S.goodMorning(toName);
  if (kind === 'good_night') return S.goodNight(toName);
  return S.dear(toName);
}

/**
 * A love note in a list: a sheet of stationery with the Playfair italic salutation, a few lines of the letter in Inter,
 * what goes with it (a photo, a voice note) and its date. A note still on its way carries a wax seal; an unread one a
 * small "New".
 */
export function LoveNoteCard({ note, box, fromName, toName, unread = false, reactions = [], onPress, style }: LoveNoteCardProps) {
  const media = mediaKindOf(note.media, note.media_remote_path);
  const backgroundUri = useLocalMedia('notes', note.bg_media || note.bg_media_remote_path ? note.id : null, 'bg_media', `${note.bg_media ?? ''}|${note.bg_media_remote_path ?? ''}`);
  const deliveredAt = note.deliver_at ?? note.created_at;
  const header = box === 'received' ? S.from(fromName) : box === 'sent' ? S.to(toName) : S.arrives(letterDateTime(deliveredAt));
  const label = [header, unread ? S.unread : null, salutation(note.kind, toName), note.body, media === 'photo' ? S.photo : media === 'voice' ? S.voiceNote : null, reactions.length > 0 ? S.reacted(reactions.join(' ')) : null, letterDate(deliveredAt)]
    .filter(Boolean)
    .join('. ');

  return (
    <LetterPaper onPress={onPress} accessibilityLabel={label} theme={themeOf(note.theme)} photoUri={backgroundUri} style={style}>
      <View style={styles.top}>
        <ThemedText type="overline" themeColor="textSecondary" numberOfLines={1} style={styles.flex}>
          {header.toUpperCase()}
        </ThemedText>
        {box === 'scheduled' ? <WaxSeal size={36} /> : unread ? <Badge label={S.unread} color="primaryText" background="primarySoft" /> : null}
      </View>
      <ThemedText type="special" numberOfLines={1}>
        {salutation(note.kind, toName)}
      </ThemedText>
      {note.body ? (
        <ThemedText type="body" themeColor={box === 'scheduled' ? 'textSecondary' : 'text'} numberOfLines={3}>
          {note.body}
        </ThemedText>
      ) : null}
      <View style={styles.bottom}>
        {media ? (
          <View style={styles.media}>
            <Icon name={media === 'photo' ? 'image' : 'mic'} size={16} color="textSecondary" />
            <ThemedText type="caption" themeColor="textSecondary">
              {media === 'photo' ? S.photo : S.voiceNote}
            </ThemedText>
          </View>
        ) : (
          <View />
        )}
        <View style={styles.end}>
          {/* What the letter got back (owner, 2026-11-24): the emoji beside its date, as the reader shows them. */}
          {reactions.length > 0 && (
            <View style={styles.reactions}>
              {reactions.map((emoji) => (
                <ThemedText key={emoji} style={styles.emoji}>
                  {emoji}
                </ThemedText>
              ))}
            </View>
          )}
          <ThemedText type="date" themeColor="textSecondary">
            {box === 'scheduled' ? S.sealed : letterDate(deliveredAt)}
          </ThemedText>
        </View>
      </View>
    </LetterPaper>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 24,
  },
  flex: {
    flex: 1,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  end: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  reactions: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  emoji: {
    fontSize: 18,
    lineHeight: 24,
  },
  media: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
