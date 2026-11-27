import { router, Stack, usePreventRemove, useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';

import { headerCloseOptions } from '@/components/header-close-button';
import { ThemedText } from '@/components/themed-text';
import { EntryTypeSwitch, type EntryCarry } from '@/components/entry-type-switch';
import { track } from '@/lib/analytics';
import { discardMedia, keepPhoto } from '@/lib/media';
import { isStored } from '@/lib/stored-uri';
import { Button, PrimaryButton } from '@/components/ui/button';
import { ChipSelect, type ChipOption } from '@/components/ui/chip-select';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { DateField } from '@/components/ui/date-field';
import { FormActions } from '@/components/ui/form-actions';
import { FormSection } from '@/components/ui/form-section';
import { SharingChoice } from '@/components/ui/sharing-choice';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { PickerDialog } from '@/components/ui/picker-dialog';
import { PickerRow } from '@/components/ui/picker-row';
import { Screen, type ScreenHandle } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { Toggle } from '@/components/ui/toggle';
import type { MilestoneKind } from '@/db/schema';
import { Spacing } from '@/constants/theme';
import { useCouple } from '@/features/couple';
import { notifyPartner } from '@/features/notify';
import { noteMilestone } from '@/features/review';
import { formatDate } from '@/lib/calendar';

import { removeMilestone, saveMilestone } from '../api/milestones';
import { useMemoryChoice, useMemoryChoices } from '../hooks/use-milestones';
import { isDirty, validateMilestone, type MilestoneDraft } from '../lib/form';
import { KIND_ICONS, MILESTONE_KINDS, repeatsByDefault } from '../lib/kinds';
import { MilestonePhotoField } from './milestone-photo-field';
import { MILESTONE_STRINGS } from '../strings';

const S = MILESTONE_STRINGS.form;

const KIND_OPTIONS: readonly ChipOption<MilestoneKind>[] = MILESTONE_KINDS.map((kind) => ({ value: kind, label: MILESTONE_STRINGS.kinds[kind], icon: KIND_ICONS[kind] }));
const REMIND_OPTIONS: readonly ChipOption<string>[] = MILESTONE_STRINGS.remindOptions.map((option) => ({ value: String(option.days), label: option.label }));

export type MilestoneFormProps = {
  /** The row's id: made when a new form opened, so a second tap or a retry saves the same row. */
  id: string;
  initial: MilestoneDraft;
  /** Editing a saved milestone: Remove is offered. */
  existing: boolean;
  /** The partner added it: only they may change who sees it. */
  sharingLocked?: boolean;
  /** After a removal: the screen closes the sheet (the form is gone by then, so it can't block leaving). */
  onRemoved?: () => void;
  /** Given by the host that swaps this form for the memory form inside the same sheet; without it the choice isn't offered. */
  onSwitch?: (carry: EntryCarry) => void;
};

/** Add or edit a milestone (a page sheet): the moment, a reminder, a note and a linked memory. */
export function MilestoneForm({ id, initial: opened, existing, sharingLocked = false, onRemoved, onSwitch }: MilestoneFormProps) {
  const couple = useCouple();
  const navigation = useNavigation();
  // Fixed when the form opens: what "unsaved changes" are measured against.
  const [initial] = useState(opened);
  const screen = useRef<ScreenHandle>(null);
  const titleRef = useRef<HostInstance>(null);
  const dateRef = useRef<HostInstance>(null);
  const [draft, setDraft] = useState(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [done, setDone] = useState(false);
  const [leaving, setLeaving] = useState<Parameters<typeof navigation.dispatch>[0] | null>(null);
  // Set when the person chose to leave (Discard, or switching to the memory form): the guard must be off before the blocked
  // action is sent again, or it is blocked again and the dialog just comes back.
  const [allowed, setAllowed] = useState(false);
  const [askRemove, setAskRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);
  const [pickingMemory, setPickingMemory] = useState(false);
  const [memoryPick, setMemoryPick] = useState<string | null>(null);

  const dirty = isDirty(initial, draft);
  // A swipe down, the X or Android's back with unsaved changes asks first.
  usePreventRemove(dirty && !done && !allowed, ({ data }) => setLeaving(data.action));
  useEffect(() => {
    if (done) router.back();
  }, [done]);

  const errors = showErrors ? validateMilestone(draft) : {};
  const update = (change: Partial<MilestoneDraft>) => setDraft((current) => ({ ...current, ...change }));

  const changeKind = (kind: MilestoneKind) =>
    setDraft((current) => {
      // A title the owner hasn't touched follows the kind ("Our wedding"); a typed one stays.
      const untouched = current.title.trim() === '' || current.title === MILESTONE_STRINGS.suggestedTitles[current.kind];
      return { ...current, kind, title: untouched ? MILESTONE_STRINGS.suggestedTitles[kind] : current.title, repeatsYearly: existing ? current.repeatsYearly : repeatsByDefault(kind) };
    });

  const save = async () => {
    const found = validateMilestone(draft);
    if (Object.keys(found).length > 0) {
      setShowErrors(true);
      screen.current?.reveal(found.title ? titleRef.current : dateRef.current);
      return;
    }
    setSaving(true);
    setSaveFailed(false);
    let keptPhoto: string | null = null;
    try {
      // A freshly picked photo is kept (shrunk, under Documents/milestones) before the row points at it.
      let photo = draft.photo;
      if (photo && !isStored(photo)) {
        photo = (await keepPhoto(photo, 'milestones')).stored;
        keptPhoto = photo;
      }
      await saveMilestone({ ...draft, photo }, id);
      if (!existing) {
        track('milestone_added', { with_photo: !!photo, shared: draft.shared });
        noteMilestone('milestone_added', id);
      }
      // The photo it replaced or lost is no longer used by anything.
      if (initial.photo && initial.photo !== photo) discardMedia(initial.photo);
      // Only a new milestone tells the partner (editing one is quiet), and only when they can see it.
      if (draft.shared && (!existing || !initial.shared)) void notifyPartner('milestone', { url: '/milestones' });
      setDone(true);
    } catch {
      // The row wasn't saved: the file just kept for it isn't used by anything.
      if (keptPhoto) discardMedia(keptPhoto);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    setRemoveFailed(false);
    try {
      await removeMilestone(id);
      discardMedia(initial.photo);
      setAskRemove(false);
      onRemoved?.();
    } catch {
      setAskRemove(false);
      setRemoveFailed(true);
    } finally {
      setRemoving(false);
    }
  };

  const linked = useMemoryChoice(draft.memoryId);
  const choices = useMemoryChoices(pickingMemory);

  return (
    <>
      <Stack.Screen options={{ title: existing ? MILESTONE_STRINGS.editTitle : MILESTONE_STRINGS.newTitle, ...headerCloseOptions({ onPress: () => router.back(), accessibilityLabel: S.cancel }) }} />
      <Screen
        ref={screen}
        footer={
          <FormActions>
            <PrimaryButton title={S.save} loading={saving} onPress={() => void save()} />
            {existing && <Button title={S.remove} variant="danger" icon="trash-2" onPress={() => setAskRemove(true)} />}
          </FormActions>
        }>
        {!existing && onSwitch && (
          <EntryTypeSwitch
            value="milestone"
            // A title that is only the kind's own suggestion isn't something the person typed, so it doesn't go across.
            onChange={() => onSwitch({ title: draft.title.trim() && draft.title.trim() !== MILESTONE_STRINGS.suggestedTitles[draft.kind] ? draft.title.trim() : null, date: draft.date })}
          />
        )}
        {saveFailed && <Notice tone="danger" message={S.errors.saveFailed} />}
        {removeFailed && <Notice tone="danger" message={S.errors.removeFailed} />}

        <FormSection title={S.sectionMoment}>
          <ChipSelect label={S.kind} options={KIND_OPTIONS} value={draft.kind} onChange={changeKind} wrap />
          <View ref={titleRef}>
            <TextField label={S.titleLabel} value={draft.title} onChangeText={(title) => update({ title })} placeholder={S.titlePlaceholder} error={errors.title} maxLength={120} returnKeyType="done" />
          </View>
          <View ref={dateRef}>
            <DateField label={S.date} value={draft.date} onChange={(date) => update({ date })} placeholder={S.datePlaceholder} error={errors.date} />
          </View>
          <SwitchRow title={S.repeats} hint={S.repeatsHint} value={draft.repeatsYearly} onChange={(repeatsYearly) => update({ repeatsYearly })} />
        </FormSection>

        <FormSection title={S.photo.section}>
          <MilestonePhotoField
            rowId={id}
            value={draft.photo}
            remote={draft.photoRemote && !draft.photo}
            picked={!!draft.photo && !isStored(draft.photo)}
            onChange={(uri, place) => update(uri ? { photo: uri, lat: place?.lat ?? null, lng: place?.lng ?? null } : { photo: null, photoRemote: false, lat: null, lng: null })}
          />
        </FormSection>

        <FormSection title={S.sectionSharing}>
          <SharingChoice shared={draft.shared} onChange={(shared) => update({ shared })} partnerName={couple.status === 'linked' ? (couple.partner?.name ?? null) : null} locked={sharingLocked} />
        </FormSection>

        <FormSection title={S.sectionReminder}>
          <SwitchRow title={S.remind} hint={S.remindHint} value={draft.remindDays !== null} onChange={(on) => update({ remindDays: on ? 1 : null })} />
          {draft.remindDays !== null && <ChipSelect label={S.remindWhen} options={REMIND_OPTIONS} value={String(draft.remindDays)} onChange={(days) => update({ remindDays: Number(days) })} wrap />}
        </FormSection>

        <FormSection title={S.sectionMore}>
          <TextField label={S.note} value={draft.note} onChangeText={(note) => update({ note })} placeholder={S.notePlaceholder} multiline maxLength={1000} />
          <PickerRow
            label={S.memory}
            text={draft.memoryId ? (linked.data?.title ?? null) : null}
            placeholder={S.memoryPlaceholder}
            clearLabel={S.memoryClear}
            onClear={() => update({ memoryId: null })}
            onPress={() => {
              setMemoryPick(draft.memoryId);
              setPickingMemory(true);
            }}
          />
        </FormSection>
      </Screen>

      <PickerDialog
        visible={pickingMemory}
        onCancel={() => setPickingMemory(false)}
        onDone={() => {
          setPickingMemory(false);
          update({ memoryId: memoryPick });
        }}>
        <View style={styles.choices}>
          <ThemedText type="cardTitle" accessibilityRole="header">
            {S.memory}
          </ThemedText>
          {choices.data?.length === 0 && (
            <ThemedText type="secondary" themeColor="textSecondary">
              {S.memoryPickerEmpty}
            </ThemedText>
          )}
          {choices.data?.map((memory) => (
            <ListRow
              key={memory.id}
              title={memory.title}
              subtitle={formatDate(memory.happened_on)}
              selected={memory.id === memoryPick}
              showChevron={false}
              onPress={() => setMemoryPick(memory.id)}
              trailing={memory.id === memoryPick ? <Icon name="check" size={18} color="primary" strokeWidth={2.25} /> : null}
              style={styles.choice}
            />
          ))}
        </View>
      </PickerDialog>

      <ConfirmationDialog
        visible={leaving !== null}
        title={S.discardTitle}
        message={S.discardMessage}
        confirmLabel={S.discard}
        cancelLabel={S.keepEditing}
        destructive
        onCancel={() => setLeaving(null)}
        onConfirm={() => {
          const action = leaving;
          setLeaving(null);
          setAllowed(true);
          setTimeout(() => {
            if (action) navigation.dispatch(action);
          }, 0);
        }}
      />
      <ConfirmationDialog
        visible={askRemove}
        title={MILESTONE_STRINGS.removeConfirm.title(initial.title)}
        message={MILESTONE_STRINGS.removeConfirm.message}
        confirmLabel={MILESTONE_STRINGS.removeConfirm.confirm}
        destructive
        busy={removing}
        onCancel={() => setAskRemove(false)}
        onConfirm={() => void remove()}
      />
    </>
  );
}

type SwitchRowProps = { title: string; hint: string; value: boolean; onChange: (value: boolean) => void };

/** A labelled switch with its explanation, inside a form card. */
function SwitchRow({ title, hint, value, onChange }: SwitchRowProps) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.switchText}>
        <ThemedText type="bodySemiBold">{title}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {hint}
        </ThemedText>
      </View>
      <Toggle value={value} onValueChange={onChange} accessibilityLabel={title} />
    </View>
  );
}

const styles = StyleSheet.create({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  switchText: {
    flex: 1,
    gap: Spacing.half,
  },
  choices: {
    gap: Spacing.two,
  },
  choice: {
    paddingHorizontal: 0,
  },
});
