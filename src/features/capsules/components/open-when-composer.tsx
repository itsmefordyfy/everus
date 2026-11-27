import { Stack, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { FormSection } from '@/components/ui/form-section';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { EvyDraftHelper } from '@/features/companion';
import { LetterPaper, NOTE_ROUTES, PhotoAttachment, VoiceRecorder, useDiscardGuard, usePartner } from '@/features/notes';
import { notifyPartner } from '@/features/notify';
import { track } from '@/lib/analytics';
import { successFeedback } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { keepFile, keepPhoto } from '@/lib/media';

import { sealOpenWhen, type NewItem } from '../api/capsules';
import { OPEN_WHEN_MAX, OPEN_WHEN_PRESETS, customCondition, validateOpenWhen, type OpenWhenCondition, type OpenWhenDraft } from '../lib/open-when';
import { CAPSULE_STRINGS } from '../strings';

const S = CAPSULE_STRINGS.openWhen;
const C = S.compose;

/**
 * Writing an Open-When letter: when it should be opened (a preset or the writer's own words), the letter, and an
 * optional photo and voice note sealed with it. One id per form, so a double tap seals one letter.
 */
export function OpenWhenComposer() {
  const partner = usePartner();
  const [formId] = useState(newId);
  const [draft, setDraft] = useState<OpenWhenDraft>({ condition: null, custom: '', body: '', photo: null, voice: null });
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);

  const update = (patch: Partial<OpenWhenDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const errors = validateOpenWhen(draft);
  const dirty = !saved && (draft.condition !== null || !!draft.body.trim() || !!draft.photo || !!draft.voice);
  const guard = useDiscardGuard(dirty, { title: CAPSULE_STRINGS.capsules.discardTitle, message: CAPSULE_STRINGS.capsules.discardMessage, discard: CAPSULE_STRINGS.capsules.discard, keep: CAPSULE_STRINGS.capsules.keep });

  useEffect(() => {
    if (!saved) return;
    if (router.canGoBack()) router.back();
    else router.replace(NOTE_ROUTES.openWhen);
  }, [saved]);

  const words = draft.condition === 'custom' ? customCondition(draft.custom) : draft.condition ? S.presets[draft.condition] : '';

  const save = async () => {
    if (saving || recording) return;
    if (Object.keys(validateOpenWhen(draft)).length > 0 || !draft.condition) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const items: NewItem[] = [{ kind: 'letter', body: draft.body.trim() }];
      if (draft.photo) items.push({ kind: 'photo', media: (await keepPhoto(draft.photo, 'capsules')).stored });
      if (draft.voice) items.push({ kind: 'voice', media: keepFile(draft.voice.uri, 'capsules', 'm4a') });
      await sealOpenWhen({ id: formId, condition: draft.condition, title: S.phrase(words), forMember: partner.memberId, items });
      track('open_when_sealed', { item_count: items.length });
      void notifyPartner('letter', { url: '/open-when' });
      successFeedback();
      setSaved(true);
    } catch {
      setSaveError(C.errors.save);
      setSaving(false);
    }
  };

  const conditionError = showErrors && errors.condition ? C.errors[errors.condition] : null;
  const bodyError = showErrors && errors.body ? (errors.body === 'empty' ? C.errors.empty : C.errors.too_long_body) : null;

  return (
    <>
      <Stack.Screen options={{ title: C.title }} />
      <Screen footer={<Button title={C.seal} icon="mail" loading={saving} disabled={recording} onPress={() => void save()} />}>
        {!partner.linked && <Notice tone="info" message={CAPSULE_STRINGS.solo(partner.name)} />}
        <ChipSelect<OpenWhenCondition>
          label={C.conditionLabel}
          wrap
          value={draft.condition}
          onChange={(condition) => update({ condition })}
          options={[...OPEN_WHEN_PRESETS.map((value) => ({ value, label: S.presets[value] })), { value: 'custom' as const, label: S.custom, icon: 'pencil' as const }]}
        />
        {conditionError && draft.condition !== 'custom' && (
          <ThemedText type="caption" themeColor="danger">
            {conditionError}
          </ThemedText>
        )}
        {draft.condition === 'custom' && (
          <TextField label={C.customLabel} value={draft.custom} onChangeText={(custom) => update({ custom })} placeholder={C.customPlaceholder} maxLength={OPEN_WHEN_MAX + 10} error={conditionError} />
        )}

        <LetterPaper spacious>
          <ThemedText type="overline" themeColor="textSecondary">
            {S.openWhen.toUpperCase()}
          </ThemedText>
          <ThemedText type="special">{words || '…'}</ThemedText>
          <TextField label={C.bodyLabel} labelHidden multiline value={draft.body} onChangeText={(body) => update({ body })} placeholder={C.bodyPlaceholder} error={bodyError} style={styles.body} />
        </LetterPaper>
        <EvyDraftHelper
          what={`a letter for my partner to open ${words || 'when they need it'}`}
          facts={words ? `The letter is for them to open ${words}.` : undefined}
          partnerName={partner.linked ? partner.name : null}
          body={draft.body}
          onChangeBody={(body) => update({ body })}
          copy={{ title: 'Need the words?', subtitle: 'Evy can write the letter for the moment they open it.', hintPlaceholder: 'What do you want them to feel?' }}
        />

        <FormSection title={C.extras} footer={C.extrasHint}>
          <PhotoAttachment value={draft.photo} onChange={(photo) => update({ photo })} />
          <VoiceRecorder value={draft.voice} onChange={(voice) => update({ voice })} onRecordingChange={setRecording} />
        </FormSection>

        {saveError && <Notice tone="danger" message={saveError} />}
      </Screen>
      {guard}
    </>
  );
}

const styles = StyleSheet.create({
  body: {
    minHeight: 180,
  },
});
