import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Notice } from '@/components/ui/notice';
import { Radius, Spacing } from '@/constants/theme';
import { pickMedia } from '@/lib/media';

import { NOTES_STRINGS } from '../strings';

const S = NOTES_STRINGS.compose;
const B = S.background;
const PREVIEW = 56;

export type BackgroundPhotoPickerProps = {
  /** The chosen photo's URI (temporary until the note is sent), or null. */
  value: string | null;
  onChange: (uri: string | null) => void;
};

/**
 * "Use your own photo" as the letter's stationery (owner, 2026-11-23). Nothing is kept until the note is sent. Choosing one
 * replaces a theme (the composer clears it), and choosing a theme clears the photo.
 */
export function BackgroundPhotoPicker({ value, onChange }: BackgroundPhotoPickerProps) {
  const [choosing, setChoosing] = useState(false);
  const [failed, setFailed] = useState(false);

  const pick = async (source: 'camera' | 'library') => {
    setFailed(false);
    const picked = await pickMedia(source).catch(() => null);
    const photo = picked?.find((item) => item.kind === 'photo');
    if (photo) onChange(photo.uri);
    else if (picked === null) setFailed(true);
  };

  return (
    <View style={styles.container}>
      {value ? (
        <View style={styles.chosen}>
          <Image source={{ uri: value }} style={styles.preview} contentFit="cover" accessible={false} />
          <View style={styles.text}>
            <ThemedText type="secondarySemiBold">{B.title}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary" numberOfLines={2}>
              {B.chosen}
            </ThemedText>
          </View>
          {/* Two round controls beside the words (two text links under them ran together and nearly overflowed). */}
          <IconButton icon="images" accessibilityLabel={B.change} onPress={() => setChoosing(true)} />
          <IconButton icon="x" accessibilityLabel={B.remove} onPress={() => onChange(null)} />
        </View>
      ) : (
        <>
          <Button title={B.add} icon="image" variant="outline" onPress={() => setChoosing(true)} />
          <ThemedText type="caption" themeColor="textSecondary">
            {B.hint}
          </ThemedText>
        </>
      )}
      {failed && <Notice tone="warning" message={B.failed} />}
      <ActionSheet
        visible={choosing}
        onClose={() => setChoosing(false)}
        options={[
          { label: S.takePhoto, icon: 'camera', onPress: () => void pick('camera') },
          { label: S.choosePhoto, icon: 'images', onPress: () => void pick('library') },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  preview: {
    width: PREVIEW,
    height: PREVIEW,
    borderRadius: Radius.small,
    borderCurve: 'continuous',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
