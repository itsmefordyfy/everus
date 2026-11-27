import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Notice } from '@/components/ui/notice';
import { Radius, Spacing } from '@/constants/theme';
import { MediaImage } from '@/features/couple';
import { pickMedia } from '@/lib/media';
import { roundCoordinate } from '@/lib/photo-metadata';

import { MILESTONE_STRINGS } from '../strings';

const P = MILESTONE_STRINGS.form.photo;
const PREVIEW = 64;

export type MilestonePhotoFieldProps = {
  /** The milestone's row id (a saved photo is drawn from it, the partner's downloaded on first show). */
  rowId: string;
  /** The kept file or a freshly picked temporary URI; null for none. */
  value: string | null;
  /** A saved photo this phone doesn't have yet (the partner's). */
  remote: boolean;
  /** Whether `value` is a fresh pick (a temporary file) rather than the saved one. */
  picked: boolean;
  /** The photo's own GPS (EXIF), when it carried any, so the milestone keeps where it was taken. */
  onChange: (uri: string | null, place?: { lat: number; lng: number } | null) => void;
};

/**
 * One photo for a milestone (owner, 2026-11-24: "an option to upload a photo in a milestone, but only one"): add from the
 * library or the camera, see it, change it or remove it. Nothing is kept until the form saves. Local to Milestones (it can't
 * borrow Notes' picker without an import cycle).
 */
export function MilestonePhotoField({ rowId, value, remote, picked, onChange }: MilestonePhotoFieldProps) {
  const [choosing, setChoosing] = useState(false);
  const [failed, setFailed] = useState(false);
  const has = !!value || remote;

  const pick = async (source: 'camera' | 'library') => {
    setFailed(false);
    const result = await pickMedia(source, { metadata: true }).catch(() => null);
    const photo = result?.find((item) => item.kind === 'photo');
    const lat = photo?.metadata?.lat ?? null;
    const lng = photo?.metadata?.lng ?? null;
    if (photo) onChange(photo.uri, lat !== null && lng !== null ? { lat: roundCoordinate(lat), lng: roundCoordinate(lng) } : null);
    else if (result === null) setFailed(true);
  };

  return (
    <View style={styles.container}>
      {has ? (
        <View style={styles.row}>
          <View style={styles.preview}>
            {picked && value ? (
              <Image source={{ uri: value }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
            ) : (
              <MediaImage table="milestones" column="photo" rowId={rowId} stored={value} style={StyleSheet.absoluteFill} />
            )}
          </View>
          <View style={styles.text}>
            <ThemedText type="secondarySemiBold">{P.title}</ThemedText>
          </View>
          <IconButton icon="images" accessibilityLabel={P.change} onPress={() => setChoosing(true)} />
          <IconButton icon="x" accessibilityLabel={P.remove} onPress={() => onChange(null)} />
        </View>
      ) : (
        <>
          <Button title={P.add} icon="image" variant="outline" onPress={() => setChoosing(true)} />
          <ThemedText type="caption" themeColor="textSecondary">
            {P.hint}
          </ThemedText>
        </>
      )}
      {failed && <Notice tone="warning" message={P.failed} />}
      <ActionSheet
        visible={choosing}
        onClose={() => setChoosing(false)}
        options={[
          { label: P.take, icon: 'camera', onPress: () => void pick('camera') },
          { label: P.choose, icon: 'images', onPress: () => void pick('library') },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  preview: {
    width: PREVIEW,
    height: PREVIEW,
    borderRadius: Radius.small,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  text: {
    flex: 1,
  },
});
