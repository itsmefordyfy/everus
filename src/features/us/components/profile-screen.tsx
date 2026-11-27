import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { DateField } from '@/components/ui/date-field';
import { FormSection } from '@/components/ui/form-section';
import { Notice } from '@/components/ui/notice';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { PersonRow } from '@/db/schema';
import { writeRow } from '@/db/write';
import { useMyMemberId } from '@/features/couple';
import { cleanName } from '@/features/onboarding';
import { todayISO } from '@/lib/calendar';
import { mediaUri } from '@/lib/media';

import { useDiscardGuard, usePhotoDraft } from '../hooks/use-form-helpers';
import { usePeopleView } from '../hooks/use-us';
import { US_STRINGS } from '../strings';

const P = US_STRINGS.profile;

export const LOVE_LANGUAGES = ['words', 'time', 'gifts', 'service', 'touch'] as const; // the same keys as Connect's love-language quiz (LOVE_LANGUAGE_KEYS)
export type LoveLanguage = (typeof LOVE_LANGUAGES)[number];

const isLoveLanguage = (value: string | null | undefined): value is LoveLanguage => LOVE_LANGUAGES.includes(value as LoveLanguage);

/** My profile: name, nickname, birthday, photo and love language (my own `people` row, shared with my partner). */
export function ProfileScreen() {
  const people = usePeopleView();
  const header = <Stack.Screen options={{ title: P.title }} />;
  if (people.loading)
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  if (people.error)
    return (
      <>
        {header}
        <ErrorState onRetry={people.refetch} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  return (
    <>
      {header}
      <ProfileForm person={people.me} />
    </>
  );
}

type ProfileFormProps = { person: PersonRow | null };

function ProfileForm({ person }: ProfileFormProps) {
  const myId = useMyMemberId();
  const [name, setName] = useState(person?.display_name ?? '');
  const [nickname, setNickname] = useState(person?.nickname ?? '');
  const [birthday, setBirthday] = useState<string | null>(person?.birthday ?? null);
  const [loveLanguage, setLoveLanguage] = useState<string | null>(person?.love_language ?? null);
  const photo = usePhotoDraft(person?.photo, 'people');
  const [nameError, setNameError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dirty =
    name !== (person?.display_name ?? '') || nickname !== (person?.nickname ?? '') || birthday !== (person?.birthday ?? null) || loveLanguage !== (person?.love_language ?? null) || photo.changed;
  const guard = useDiscardGuard(dirty && !saving);

  const save = async () => {
    const clean = cleanName(name);
    if (!clean) {
      setNameError(P.nameError);
      return;
    }
    setNameError(null);
    setProblem(null);
    setSaving(true);
    try {
      await writeRow('people', { id: myId, display_name: clean, nickname: nickname.trim() || null, birthday, love_language: loveLanguage, photo: photo.photo });
      photo.commit();
      guard.leave();
    } catch {
      setProblem(P.saveFailed);
      setSaving(false);
    }
  };

  const choose = async () => {
    setProblem(null);
    if (!(await photo.choose())) setProblem(P.photoFailed);
  };

  return (
    <Screen footer={<Button title={P.save} loading={saving} onPress={() => void save()} />}>
      <View style={styles.form}>
        <View style={styles.photo}>
          <ProfileAvatar name={cleanName(name) ?? '?'} uri={mediaUri(photo.photo)} size={112} />
          <View style={styles.photoActions}>
            <Button title={photo.photo ? P.changePhoto : P.choosePhoto} variant="secondary" size="small" icon="camera" onPress={() => void choose()} />
            {photo.photo && <Button title={P.removePhoto} variant="ghost" size="small" onPress={photo.remove} />}
          </View>
        </View>
        {problem && <Notice tone="danger" message={problem} />}
        <FormSection title={US_STRINGS.groups.me}>
          <TextField
            label={P.name}
            value={name}
            onChangeText={(value) => {
              setName(value);
              if (nameError) setNameError(null);
            }}
            error={nameError}
            autoCapitalize="words"
            maxLength={60}
          />
          <TextField label={P.nickname} hint={P.nicknameHint} value={nickname} onChangeText={setNickname} autoCapitalize="words" maxLength={40} />
          <DateField label={P.birthday} placeholder={P.birthdayPlaceholder} value={birthday} onChange={setBirthday} clearLabel={P.clear} maximumDate={todayISO()} initialDate="1995-01-01" />
        </FormSection>
        <FormSection title={P.loveLanguage} footer={P.loveLanguageHint}>
          <ChipSelect
            wrap
            value={isLoveLanguage(loveLanguage) ? loveLanguage : null}
            onChange={(value) => setLoveLanguage(value === loveLanguage ? null : value)}
            options={LOVE_LANGUAGES.map((value) => ({ value, label: P.loveLanguages[value] }))}
          />
        </FormSection>
      </View>
      {guard.dialog}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.four,
  },
  photo: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  photoActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
