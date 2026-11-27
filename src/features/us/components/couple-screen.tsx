import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { FormSection } from '@/components/ui/form-section';
import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { IconTile } from '@/components/ui/icon-tile';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { COUPLE_PROFILE_ID, type CoupleProfileRow } from '@/db/schema';
import { writeRow } from '@/db/write';
import { MediaImage } from '@/features/couple';
import { todayISO } from '@/lib/calendar';
import { mediaUri } from '@/lib/media';
import { useTheme } from '@/hooks/use-theme';

import { useDiscardGuard, usePhotoDraft } from '../hooks/use-form-helpers';
import { useCoupleProfile } from '../hooks/use-us';
import { US_STRINGS } from '../strings';

const C = US_STRINGS.couple;

/** Our story: when it began, a name for the two of us, and the cover photo (the couple's single shared profile row). */
export function CoupleScreen() {
  const profile = useCoupleProfile();
  const header = <Stack.Screen options={{ title: C.title }} />;
  if (profile.isPending)
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  if (profile.isError)
    return (
      <>
        {header}
        <ErrorState onRetry={() => void profile.refetch()} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  return (
    <>
      {header}
      <CoupleForm profile={profile.data} />
    </>
  );
}

type CoupleFormProps = { profile: CoupleProfileRow | null };

function CoupleForm({ profile }: CoupleFormProps) {
  const theme = useTheme();
  const [startDate, setStartDate] = useState<string | null>(profile?.start_date ?? null);
  const [title, setTitle] = useState(profile?.couple_title ?? '');
  const cover = usePhotoDraft(profile?.cover_photo, 'couple');
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = startDate !== (profile?.start_date ?? null) || title !== (profile?.couple_title ?? '') || cover.changed;
  const guard = useDiscardGuard(dirty && !saving);
  // The partner's cover that this phone hasn't downloaded yet still shows (until a new one is picked).
  const showRemote = !cover.changed && !cover.photo && !!profile?.cover_photo_remote_path;

  const save = async () => {
    setProblem(null);
    setSaving(true);
    try {
      const row: Record<string, unknown> = { id: COUPLE_PROFILE_ID, start_date: startDate, couple_title: title.trim() || null };
      if (cover.changed) row.cover_photo = cover.photo;
      await writeRow('couple_profile', row);
      cover.commit();
      guard.leave();
    } catch {
      setProblem(US_STRINGS.profile.saveFailed);
      setSaving(false);
    }
  };

  const choose = async () => {
    setProblem(null);
    if (!(await cover.choose())) setProblem(US_STRINGS.profile.photoFailed);
  };

  const localCover = mediaUri(cover.photo);
  return (
    <Screen footer={<Button title={C.save} loading={saving} onPress={() => void save()} />}>
      <View style={styles.form}>
        <View style={[styles.cover, { backgroundColor: theme.backgroundSecondary }]}>
          {localCover ? (
            <Image source={{ uri: localCover }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessibilityLabel={C.cover} />
          ) : showRemote ? (
            <MediaImage table="couple_profile" column="cover_photo" rowId={COUPLE_PROFILE_ID} stored={null} style={StyleSheet.absoluteFill} accessibilityLabel={C.cover} />
          ) : (
            <View style={styles.coverEmpty}>
              <IconTile icon="image" background="backgroundElement" />
              <ThemedText type="secondary" themeColor="textSecondary" style={styles.coverHint}>
                {C.coverHint}
              </ThemedText>
              <Button title={C.chooseCover} variant="secondary" icon="images" onPress={() => void choose()} />
            </View>
          )}
          {/* With a cover, changing or removing it are two round controls on the photo itself (they floated as two cramped
              half-width buttons whose labels wrapped); each is named for screen readers. */}
          {(localCover || showRemote) && (
            <View style={styles.coverControls}>
              <GlassIconButton icon="images" appearance="dark" accessibilityLabel={C.changeCover} onPress={() => void choose()} />
              {localCover && <GlassIconButton icon="trash-2" appearance="dark" accessibilityLabel={C.removeCover} onPress={cover.remove} />}
            </View>
          )}
        </View>
        {problem && <Notice tone="danger" message={problem} />}
        <FormSection title={C.title}>
          <DateField label={C.startDate} placeholder={C.startDatePlaceholder} hint={C.startDateHint} value={startDate} onChange={setStartDate} maximumDate={todayISO()} />
          <TextField label={C.coupleTitle} hint={C.coupleTitleHint} value={title} onChangeText={setTitle} autoCapitalize="words" maxLength={60} />
        </FormSection>
      </View>
      {guard.dialog}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
  },
  cover: {
    aspectRatio: 4 / 3,
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  coverEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  coverHint: {
    textAlign: 'center',
  },
  coverControls: {
    position: 'absolute',
    right: Spacing.three,
    bottom: Spacing.three,
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
