import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Notice } from '@/components/ui/notice';
import { Spacing } from '@/constants/theme';
import type { JournalEntryRow } from '@/db/schema';
import { successFeedback } from '@/lib/haptics';
import { newId } from '@/lib/id';

import { useSharePartner, useShareEntry } from '../hooks/use-journal';
import { shareProblem, sharedNoteText } from '../lib/share';
import { PRIVATE_STRINGS } from '../strings';

export type ShareEntryProps = {
  /** The entry as saved: what is shared is the saved words, never unsaved edits. */
  entry: JournalEntryRow;
  /** The form has unsaved changes: sharing waits until they're saved. */
  dirty: boolean;
};

const S = PRIVATE_STRINGS.share;
/** The dialog quotes up to this many characters; the note carries all of them. */
const PREVIEW_LENGTH = 320;

/**
 * "Share with <partner>": the one way anything leaves the private space. It asks first, quoting exactly the words that
 * will go, then writes a love note (a synced `notes` row from me). The entry stays here, private and unchanged.
 */
export function ShareEntry({ entry, dirty }: ShareEntryProps) {
  const partner = useSharePartner();
  const share = useShareEntry();
  const name = partner.name ?? S.partnerFallback;
  // One note id per opening of the dialog, so a double tap on Share writes one note.
  const [noteId, setNoteId] = useState<string | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const text = sharedNoteText(entry);
  const preview = text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH - 1).trimEnd()}…` : text;

  const open = () => {
    setHint(null);
    if (dirty) return setHint(S.saveFirst);
    const problem = shareProblem(entry);
    if (problem) return setHint(problem === 'too_long' ? S.tooLong : PRIVATE_STRINGS.editor.emptyError);
    share.reset();
    setNoteId(newId());
  };

  const confirm = () => {
    if (!noteId) return;
    share.mutate(
      { entry, noteId, partnerId: partner.id },
      {
        onSuccess: (note) => {
          successFeedback();
          setSharedId(note.id);
          setNoteId(null);
        },
      },
    );
  };

  return (
    <View style={styles.root}>
      <Button title={S.action(name)} icon="send" variant="outline" onPress={open} />
      {hint && <Notice tone="info" message={hint} />}
      {sharedId && (
        <Notice tone="success">
          <ThemedText type="secondary">{S.done(name)}</ThemedText>
          <Button title={S.viewNote} variant="ghost" size="small" onPress={() => router.push({ pathname: '/notes/[id]', params: { id: sharedId } } as Href)} />
        </Notice>
      )}
      <ConfirmationDialog
        visible={noteId !== null}
        title={S.title(name)}
        message={`${partner.linked ? S.message(name, preview) : S.soloMessage(name, preview)}${share.isError ? `\n\n${S.failed}` : ''}`}
        confirmLabel={S.confirm}
        busy={share.isPending}
        onConfirm={confirm}
        onCancel={() => setNoteId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.two,
  },
});
