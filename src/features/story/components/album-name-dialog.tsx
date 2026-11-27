import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { FadingDialog } from '@/components/ui/fading-dialog';
import { SharingChoice } from '@/components/ui/sharing-choice';
import { TextField } from '@/components/ui/text-field';
import { UI_STRINGS } from '@/components/ui/strings';
import { Spacing } from '@/constants/theme';

import { useCouple, useMyMemberId } from '@/features/couple';

import { STORY_STRINGS } from '../strings';

export type AlbumNameDialogProps = {
  visible: boolean;
  /** "New album" or "Rename album". */
  title: string;
  confirmLabel: string;
  initialName?: string;
  /** Saves the name and who sees the album; the dialog stays open, keeping what was typed, if it throws. */
  onSubmit: (name: string, shared: boolean) => Promise<void>;
  /** Starting choice for Shared / Only me (a new album starts shared). */
  initialShared?: boolean;
  /** Who made the album when renaming one (only they may change who sees it); leave out for a new album. */
  ownerId?: string | null;
  onCancel: () => void;
};

const NAME_MAX = 60;

/** Asks for an album's name: a card over the screen with the field focused, Cancel and the action. */
export function AlbumNameDialog({ visible, title, confirmLabel, initialName = '', initialShared = true, ownerId = null, onSubmit, onCancel }: AlbumNameDialogProps) {
  const couple = useCouple();
  const me = useMyMemberId();
  const [name, setName] = useState(initialName);
  const [shared, setShared] = useState(initialShared);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Each opening starts from the given name.
  const [openedWith, setOpenedWith] = useState<string | null>(null);
  if (visible && openedWith !== initialName) {
    setOpenedWith(initialName);
    setName(initialName);
    setShared(initialShared);
    setError(null);
  }
  if (!visible && openedWith !== null) setOpenedWith(null);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(STORY_STRINGS.albums.nameRequired);
      return;
    }
    setBusy(true);
    try {
      await onSubmit(trimmed.slice(0, NAME_MAX), shared);
    } catch {
      setError(STORY_STRINGS.albums.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FadingDialog visible={visible} onCancel={busy ? () => {} : onCancel}>
      <View style={styles.body}>
        <ThemedText type="title" accessibilityRole="header" style={styles.center}>
          {title}
        </ThemedText>
        <TextField
          label={STORY_STRINGS.albums.nameLabel}
          placeholder={STORY_STRINGS.albums.namePlaceholder}
          value={name}
          onChangeText={(text) => {
            setName(text);
            if (error) setError(null);
          }}
          error={error}
          maxLength={NAME_MAX}
          autoFocus
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
        />
        <SharingChoice shared={shared} onChange={setShared} partnerName={couple.status === 'linked' ? (couple.partner?.name ?? null) : null} locked={ownerId !== null && ownerId !== me} />
      </View>
      <View style={styles.actions}>
        <Button title={UI_STRINGS.cancel} variant="outline" onPress={onCancel} disabled={busy} style={styles.action} />
        <Button title={confirmLabel} onPress={() => void submit()} loading={busy} style={styles.action} />
      </View>
    </FadingDialog>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  action: {
    flex: 1,
  },
});
