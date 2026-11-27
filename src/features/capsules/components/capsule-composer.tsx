import { Stack, router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { DateField } from '@/components/ui/date-field';
import { FormSection } from '@/components/ui/form-section';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { EvyDraftHelper } from '@/features/companion';
import { NOTE_ROUTES, PhotoAttachment, letterDate, useDiscardGuard, usePartner } from '@/features/notes';
import { notifyPartner } from '@/features/notify';
import { noteMilestone } from '@/features/review';
import { track } from '@/lib/analytics';
import { addDays } from '@/lib/dates';
import { todayISO } from '@/lib/calendar';
import { successFeedback } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { keepPhoto } from '@/lib/media';

import { sealCapsule } from '../api/capsules';
import { EMPTY_ITEMS, itemCount, keepItems, type ItemsDraft } from '../api/keep';
import { useUnlockContext } from '../hooks/use-capsules';
import { CAPSULE_TITLE_MAX, unlockAtOf, unlockSuggestions, validateCapsule, type UnlockSuggestion } from '../lib/time-capsule';
import { CAPSULE_STRINGS } from '../strings';
import { ItemsEditor } from './items-editor';

const S = CAPSULE_STRINGS.capsules;
const C = S.compose;

function suggestionLabel(suggestion: UnlockSuggestion): string {
  const name = suggestion.kind === 'anniversary' ? C.suggestion.anniversary(suggestion.years) : suggestion.kind === 'years' ? C.suggestion.years(suggestion.years) : suggestion.title;
  return `${name} · ${letterDate(unlockAtOf(suggestion.day))}`;
}

/**
 * A new time capsule: a name, the day it opens (with picks from the couple's anniversary and milestones), an optional
 * cover, and what the creator seals in. The partner adds their own from the capsule's screen until it opens.
 */
export function CapsuleComposer() {
  const partner = usePartner();
  const context = useUnlockContext();
  const [formId] = useState(newId);
  const [title, setTitle] = useState('');
  const [unlockDay, setUnlockDay] = useState<string | null>(null);
  const [cover, setCover] = useState<string | null>(null);
  const [items, setItems] = useState<ItemsDraft>(EMPTY_ITEMS);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);

  const today = todayISO();
  const count = itemCount(items);
  const errors = validateCapsule({ title, unlockDay, itemCount: count }, today);
  const dirty = !saved && (!!title.trim() || !!unlockDay || !!cover || count > 0);
  const guard = useDiscardGuard(dirty, { title: S.discardTitle, message: S.discardMessage, discard: S.discard, keep: S.keep });
  const suggestions = context.data ? unlockSuggestions(context.data.startDate, context.data.milestones, today, new Date()).slice(0, 5) : [];

  useEffect(() => {
    if (!saved) return;
    if (router.canGoBack()) router.back();
    else router.replace(NOTE_ROUTES.capsules);
  }, [saved]);

  const pickSuggestion = (day: string) => {
    setUnlockDay(day);
    const suggestion = suggestions.find((item) => item.day === day);
    // A blank name takes the occasion's, which is usually what the capsule is for.
    if (suggestion && !title.trim() && suggestion.kind !== 'years') setTitle(suggestion.kind === 'anniversary' ? C.suggestion.anniversary(suggestion.years) : suggestion.title);
  };

  const save = async () => {
    if (saving || recording) return;
    if (Object.keys(validateCapsule({ title, unlockDay, itemCount: count }, todayISO())).length > 0 || !unlockDay) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const kept = await keepItems(items);
      const keptCover = cover ? (await keepPhoto(cover, 'capsules')).stored : null;
      await sealCapsule({ id: formId, title: title.trim(), unlockAt: unlockAtOf(unlockDay), cover: keptCover, items: kept }, partner.me);
      track('capsule_sealed', { item_count: kept.length });
      noteMilestone('capsule_sealed', formId);
      void notifyPartner('capsule', { url: `/capsules/${formId}` });
      successFeedback();
      setSaved(true);
    } catch {
      setSaveError(C.errors.save);
      setSaving(false);
    }
  };

  const err = <K extends keyof typeof errors>(key: K) => (showErrors && errors[key] ? errors[key] : null);
  const titleError = err('title');
  const dayError = err('unlockDay');

  return (
    <>
      <Stack.Screen options={{ title: C.title }} />
      <Screen footer={<Button title={C.seal} icon="lock" loading={saving} disabled={recording} onPress={() => void save()} />}>
        {!partner.linked && <Notice tone="info" message={CAPSULE_STRINGS.solo(partner.name)} />}
        <TextField label={C.titleLabel} value={title} onChangeText={setTitle} placeholder={C.titlePlaceholder} maxLength={CAPSULE_TITLE_MAX + 10} error={titleError ? C.errors[titleError] : null} />

        <FormSection title={C.opensLabel}>
          <DateField label={C.opensLabel} value={unlockDay} onChange={setUnlockDay} placeholder={C.opensPlaceholder} minimumDate={addDays(today, 1)} error={dayError ? C.errors[dayError] : null} />
          {suggestions.length > 0 && (
            <ChipSelect label={C.suggestions} wrap value={unlockDay} onChange={pickSuggestion} options={suggestions.map((suggestion) => ({ value: suggestion.day, label: suggestionLabel(suggestion), icon: 'calendar-heart' as const }))} />
          )}
        </FormSection>

        <FormSection title={C.cover}>
          <PhotoAttachment value={cover} onChange={setCover} addLabel={C.addCover} />
        </FormSection>

        <ItemsEditor
          title={C.inside}
          footer={C.insideHint(partner.name)}
          letterLabel={C.letterLabel}
          letterPlaceholder={C.letterPlaceholder}
          value={items}
          onChange={setItems}
          onRecordingChange={setRecording}
          error={showErrors && errors.items ? C.errors.items : null}
          letterHelper={
            <EvyDraftHelper
              what={`a letter to our future selves, to be read together${unlockDay ? ` on ${unlockDay}` : ' one day'}`}
              facts={[title.trim() && `Capsule title: ${title.trim()}.`, unlockDay && `It opens on ${unlockDay}.`].filter(Boolean).join(' ')}
              partnerName={partner.linked ? partner.name : null}
              body={items.letter}
              onChangeBody={(letter) => setItems((current) => ({ ...current, letter }))}
              copy={{ title: 'Need the words?', subtitle: 'Evy can help you write to your future selves.', hintPlaceholder: 'What do you want to remember about today?' }}
            />
          }
        />

        {saveError && <Notice tone="danger" message={saveError} />}
      </Screen>
      {guard}
    </>
  );
}
