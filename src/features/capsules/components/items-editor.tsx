import { Image } from 'expo-image';
import { useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { FormSection } from '@/components/ui/form-section';
import { IconButton } from '@/components/ui/icon-button';
import { TextField } from '@/components/ui/text-field';
import { HeroInk, Radius, Spacing } from '@/constants/theme';
import { VoiceRecorder } from '@/features/notes';
import { pickMedia } from '@/lib/media';

import type { ItemsDraft } from '../api/keep';
import { CAPSULE_STRINGS } from '../strings';

export type ItemsEditorProps = {
  value: ItemsDraft;
  /** A state setter: updates go through the current value, so a recording that stops on its own keeps the letter typed meanwhile. */
  onChange: Dispatch<SetStateAction<ItemsDraft>>;
  letterLabel: string;
  letterPlaceholder: string;
  title: string;
  footer?: string;
  error?: string | null;
  onRecordingChange?: (recording: boolean) => void;
  /** Something under the letter (Evy's "write it" helper), which the form composes in. */
  letterHelper?: ReactNode;
};

/** At most this many photos in one go: a capsule is a keepsake, not an album. */
export const MAX_PHOTOS = 6;

const S = CAPSULE_STRINGS.capsules.compose;

/** What goes into a capsule: a letter, a few photos and a voice note, all optional (the form checks there's something). */
export function ItemsEditor({ value, onChange, letterLabel, letterPlaceholder, title, footer, error, onRecordingChange, letterHelper }: ItemsEditorProps) {
  const [choosing, setChoosing] = useState(false);
  const room = MAX_PHOTOS - value.photos.length;

  const pick = async (source: 'camera' | 'library') => {
    const picked = await pickMedia(source, { multiple: source === 'library', limit: room }).catch(() => null);
    const photos = (picked ?? []).filter((item) => item.kind === 'photo').map((item) => item.uri);
    if (photos.length) onChange((current) => ({ ...current, photos: [...current.photos, ...photos].slice(0, MAX_PHOTOS) }));
  };

  return (
    <FormSection title={title} footer={footer}>
      <TextField label={letterLabel} multiline value={value.letter} onChangeText={(letter) => onChange((current) => ({ ...current, letter }))} placeholder={letterPlaceholder} error={error} style={styles.letter} />
      {letterHelper}
      {value.photos.length > 0 && (
        <View style={styles.grid}>
          {value.photos.map((uri) => (
            <View key={uri} style={styles.thumb}>
              <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
              <IconButton
                icon="x"
                accessibilityLabel={CAPSULE_STRINGS.capsules.removeItem}
                tint={HeroInk.text}
                background="none"
                iconSize={16}
                style={[styles.remove, { backgroundColor: HeroInk.chip }]}
                onPress={() => onChange((current) => ({ ...current, photos: current.photos.filter((photo) => photo !== uri) }))}
              />
            </View>
          ))}
        </View>
      )}
      {room > 0 && <Button title={S.addPhoto} icon="image" variant="secondary" onPress={() => setChoosing(true)} />}
      <VoiceRecorder value={value.voice} onChange={(voice) => onChange((current) => ({ ...current, voice }))} onRecordingChange={onRecordingChange} />
      <ActionSheet
        visible={choosing}
        onClose={() => setChoosing(false)}
        options={[
          { label: S.takePhoto, icon: 'camera', onPress: () => void pick('camera') },
          { label: S.choosePhoto, icon: 'images', onPress: () => void pick('library') },
        ]}
      />
    </FormSection>
  );
}

const styles = StyleSheet.create({
  letter: {
    minHeight: 140,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  thumb: {
    width: '31%',
    aspectRatio: 1,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  remove: {
    position: 'absolute',
    top: Spacing.one,
    right: Spacing.one,
  },
});
