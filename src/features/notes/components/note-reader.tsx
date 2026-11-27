import { Stack, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { ActionSheet } from '@/components/ui/action-sheet';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Notice } from '@/components/ui/notice';
import { ripple } from '@/components/ui/press';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { MediaImage, useLocalMedia, useMyMemberId } from '@/features/couple';
import { notifyPartner } from '@/features/notify';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { markRead, removeNote, setReaction } from '../api/notes';
import { letterPage, printLetter, shareLetterPdf } from '../api/print-letter';
import { useNote } from '../hooks/use-notes';
import { nameOf, usePartner } from '../hooks/use-partner';
import { useNow } from '../hooks/use-now';
import { mediaKindOf } from '../lib/compose';
import { letterDateTime, longDate } from '../lib/format';
import { boxOf, perMemberId, senderOf } from '../lib/inbox';
import { REACTIONS } from '../lib/reactions';
import { themeOf } from '../lib/themes';
import { NOTES_STRINGS } from '../strings';
import { headerActionOptions } from './header-action';
import { LetterPaper } from './letter-paper';
import { LetterUnfold } from './letter-unfold';
import { salutation } from './love-note-card';
import { VoicePlayer } from './voice-player';
import { WaxSeal } from './wax-seal';

export type NoteReaderProps = { id: string };

const S = NOTES_STRINGS;

/** One note read as a letter: marked read when the recipient opens it, with reactions, its voice note and photo. */
export function NoteReader({ id }: NoteReaderProps) {
  const theme = useTheme();
  const me = useMyMemberId();
  const partner = usePartner();
  const now = useNow();
  const query = useNote(id);
  const note = query.data?.note ?? null;
  const media = note ? mediaKindOf(note.media, note.media_remote_path) : null;
  const voiceUri = useLocalMedia('notes', media === 'voice' ? note?.id : null, 'media', note?.media ?? note?.media_remote_path);
  // The writer's own photo as the stationery (the partner's copy is fetched first if it isn't here yet).
  const backgroundUri = useLocalMedia('notes', note && (note.bg_media || note.bg_media_remote_path) ? note.id : null, 'bg_media', `${note?.bg_media ?? ''}|${note?.bg_media_remote_path ?? ''}`);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [printing, setPrinting] = useState<'print' | 'pdf' | null>(null);
  const marked = useRef(false);

  const box = note ? boxOf(note, me, now) : null;
  const myRead = query.data?.reads.some((read) => read.id === perMemberId(id, me)) ?? false;

  // Opening a received letter reads it (once; the read row is the same id however often it's written).
  useEffect(() => {
    if (box !== 'received' || myRead || marked.current) return;
    marked.current = true;
    void markRead(id, me).catch(() => {
      marked.current = false;
    });
  }, [box, myRead, id, me]);

  const options = <Stack.Screen options={{ title: S.reader.title }} />;
  if (query.isPending) {
    return (
      <>
        {options}
        <LoadingState />
      </>
    );
  }
  if (query.error) {
    return (
      <>
        {options}
        <ErrorState message={S.loadError} onRetry={() => void query.refetch()} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  }
  if (!note || !box || note.kind === 'pulse') {
    return (
      <>
        {options}
        <NotFoundState icon="mail" title={S.notFound.title} message={S.notFound.message} />
      </>
    );
  }

  const sender = senderOf(note, me);
  const toName = box === 'received' ? partner.myName : partner.name;
  const deliveredAt = note.deliver_at ?? note.created_at;
  const reactions = query.data?.reactions ?? [];
  const mine = reactions.find((reaction) => reaction.member_id === me)?.emoji ?? null;
  const theirs = reactions.find((reaction) => reaction.member_id !== me)?.emoji ?? null;
  const partnerRead = query.data?.reads.find((read) => read.member_id !== me) ?? null;

  const react = async (emoji: string) => {
    tapFeedback();
    setProblem(null);
    const next = mine === emoji ? null : emoji;
    try {
      await setReaction(id, me, next);
      // The sender hears about a reaction (never about one taken back).
      if (next !== null && note && senderOf(note, me) !== me) void notifyPartner('reaction', { url: `/notes/${id}` });
    } catch {
      setProblem(S.compose.errors.save);
    }
  };

  const print = async (how: 'print' | 'pdf') => {
    tapFeedback();
    setProblem(null);
    setPrinting(how);
    try {
      const html = await letterPage(note, { salutation: salutation(note.kind, toName), signature: S.signature(nameOf(partner, sender)), date: longDate(deliveredAt) });
      if (how === 'print') await printLetter(html);
      else await shareLetterPdf(html);
    } catch {
      // Closing the print or share sheet isn't a failure on iOS; only a page that couldn't be made says so.
      if (how === 'pdf') setProblem(S.print.failed);
    } finally {
      setPrinting(null);
    }
  };

  const remove = async () => {
    setRemoving(true);
    try {
      await removeNote(note);
      setConfirmRemove(false);
      if (router.canGoBack()) router.back();
    } catch {
      setRemoving(false);
      setConfirmRemove(false);
      setProblem(S.reader.removeFailed);
    }
  };

  // Print, Save as PDF and Remove live behind one round "more" button in the header, so the letter and its reactions
  // or read status stay the whole page (owner, 2026-11-23: the buttons under the letter sat awkwardly).
  const actions = [
    ...(box !== 'scheduled'
      ? [
          { label: S.print.print, icon: 'printer' as const, onPress: () => void print('print') },
          { label: S.print.pdf, icon: 'file-down' as const, onPress: () => void print('pdf') },
        ]
      : []),
    ...(box !== 'received' ? [{ label: S.reader.remove, icon: 'trash-2' as const, destructive: true, onPress: () => setConfirmRemove(true) }] : []),
  ];

  return (
    <>
      <Stack.Screen
        options={{
          title: S.reader.title,
          ...(actions.length > 0 ? headerActionOptions({ icon: 'ellipsis', accessibilityLabel: S.reader.more, onPress: () => printing === null && setMenuOpen(true) }) : {}),
        }}
      />
      <Screen>
        <LetterUnfold active={box === 'received' && !myRead}>
          <LetterPaper spacious theme={themeOf(note.theme)} photoUri={backgroundUri}>
            <View style={styles.dateRow}>
              <ThemedText type="date" themeColor="textSecondary" style={styles.flex}>
                {longDate(deliveredAt)}
              </ThemedText>
              {box === 'scheduled' && <WaxSeal size={40} accessibilityLabel={S.sealed} />}
            </View>
            <ThemedText type="title" accessibilityRole="header">
              {salutation(note.kind, toName)}
            </ThemedText>
            {note.body ? (
              <ThemedText type="body" selectable style={styles.body}>
                {note.body}
              </ThemedText>
            ) : null}
            {media === 'photo' && <MediaImage table="notes" column="media" rowId={note.id} stored={note.media} style={styles.photo} accessibilityLabel={S.photo} />}
            {media === 'voice' && <VoicePlayer uri={voiceUri} />}
            <ThemedText type="special" style={styles.signature}>
              {S.signature(nameOf(partner, sender))}
            </ThemedText>
          </LetterPaper>
        </LetterUnfold>

        {box === 'scheduled' && <Notice tone="info" message={S.arrives(letterDateTime(deliveredAt, now))} />}

        {box === 'received' && (
          <View style={styles.reactions} accessibilityRole="radiogroup" accessibilityLabel={S.reader.reactLabel}>
            {REACTIONS.map((reaction) => {
              const chosen = mine === reaction.emoji;
              return (
                <Pressable
                  key={reaction.key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: chosen }}
                  accessibilityLabel={S.reader.reactions[reaction.key]}
                  android_ripple={ripple(theme.ripple)}
                  onPress={() => void react(reaction.emoji)}
                  style={[styles.reaction, { backgroundColor: chosen ? theme.primarySoft : theme.backgroundElement, borderColor: chosen ? theme.primary : theme.border }]}>
                  <ThemedText style={styles.emoji}>{reaction.emoji}</ThemedText>
                </Pressable>
              );
            })}
          </View>
        )}

        {box === 'sent' && (
          <View style={styles.status}>
            <ThemedText type="secondary" themeColor="textSecondary">
              {partnerRead ? S.reader.readOn(letterDateTime(partnerRead.read_at, now)) : S.reader.notReadYet}
            </ThemedText>
            {theirs && (
              // What the receiver reacted with, big and clear (read-only: only the receiver can react).
              <View
                accessibilityRole="text"
                accessibilityLabel={`${S.reader.reactedWith(partner.name)} ${theirs}`}
                style={[styles.theirReaction, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}>
                <ThemedText style={styles.theirEmoji}>{theirs}</ThemedText>
                <ThemedText type="label" themeColor="primary">
                  {S.reader.reactedWith(partner.name)}
                </ThemedText>
              </View>
            )}
          </View>
        )}

        {problem && <Notice tone="danger" message={problem} />}

      </Screen>
      <ActionSheet visible={menuOpen} options={actions} onClose={() => setMenuOpen(false)} />
      <ConfirmationDialog
        visible={confirmRemove}
        title={S.reader.removeTitle}
        message={box === 'scheduled' ? S.reader.removeScheduledMessage : S.reader.removeMessage(partner.name)}
        confirmLabel={S.reader.remove}
        destructive
        busy={removing}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmRemove(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  body: {
    marginTop: Spacing.one,
  },
  photo: {
    aspectRatio: 4 / 3,
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
  },
  signature: {
    textAlign: 'right',
    marginTop: Spacing.two,
  },
  reactions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  reaction: {
    width: MinTouchSize + Spacing.one,
    height: MinTouchSize + Spacing.one,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  emoji: {
    fontSize: 22,
    lineHeight: 28,
  },
  status: {
    gap: Spacing.two,
    alignItems: 'center',
  },
  theirReaction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  theirEmoji: {
    fontSize: 28,
    lineHeight: 34,
  },
});
