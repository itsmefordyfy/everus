import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { HeroInk, Radius, Spacing } from '@/constants/theme';
import { pickMedia } from '@/lib/media';

import { NOTES_STRINGS } from '../strings';

export type PhotoAttachmentProps = {
  /** The picked photo's URI (temporary until the form saves it), or null. */
  value: string | null;
  onChange: (uri: string | null) => void;
  /** The add button's words; "Photo" by default. */
  addLabel?: string;
};

const S = NOTES_STRINGS.compose;

/** One photo to go with a letter: add (camera or library), see it, remove it. Nothing is kept until the form saves. */
export function PhotoAttachment({ value, onChange, addLabel = S.addPhoto }: PhotoAttachmentProps) {
  const [choosing, setChoosing] = useState(false);

  const pick = async (source: 'camera' | 'library') => {
    const picked = await pickMedia(source).catch(() => null);
    const photo = picked?.find((item) => item.kind === 'photo');
    if (photo) onChange(photo.uri);
  };

  if (value) {
    return (
      <View style={styles.preview}>
        <Image source={{ uri: value }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessible={false} />
        <IconButton icon="x" accessibilityLabel={S.removePhoto} tint={HeroInk.text} background="none" style={[styles.remove, { backgroundColor: HeroInk.chip }]} onPress={() => onChange(null)} />
      </View>
    );
  }

  return (
    <>
      <Button title={addLabel} icon="image" variant="secondary" onPress={() => setChoosing(true)} />
      <ActionSheet
        visible={choosing}
        onClose={() => setChoosing(false)}
        options={[
          { label: S.takePhoto, icon: 'camera', onPress: () => void pick('camera') },
          { label: S.choosePhoto, icon: 'images', onPress: () => void pick('library') },
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  preview: {
    aspectRatio: 4 / 3,
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  remove: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
  },
});
