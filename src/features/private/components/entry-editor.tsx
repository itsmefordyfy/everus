import { Stack, router, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect, type ChipOption } from '@/components/ui/chip-select';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { FormActions } from '@/components/ui/form-actions';
import { Notice } from '@/components/ui/notice';
import { Screen, type ScreenHandle } from '@/components/ui/screen';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { JournalEntryRow, JournalKind } from '@/db/schema';
import { track } from '@/lib/analytics';
import { formatDate } from '@/lib/calendar';
import { localDay } from '@/lib/dates';
import { newId } from '@/lib/id';

import { promptById, randomPrompt } from '../content/reflection-prompts';
import { useEntry, useRemoveEntry, useSaveEntry } from '../hooks/use-journal';
import { entryRowFromDraft, JOURNAL_KINDS, validateEntry, type EntryErrors, type EntryForm } from '../lib/entries';
import { isMoodLevel } from '../lib/moods';
import { PRIVATE_STRINGS } from '../strings';
import { KIND_ICONS } from './entry-card';
import { MoodScale } from './mood-scale';
import { PromptPicker } from './prompt-picker';
import { ShareEntry } from './share-entry';

const S = PRIVATE_STRINGS.editor;

const KIND_OPTIONS: readonly ChipOption<JournalKind>[] = JOURNAL_KINDS.map((kind) => ({ value: kind, label: PRIVATE_STRINGS.kinds[kind], icon: KIND_ICONS[kind] }));

/** A new entry's starting words: gratitude opens on its three numbered lines, a reflection on a prompt. */
function startingForm(kind: JournalKind): EntryForm {
  return {
    kind,
    title: '',
    body: kind === 'gratitude' ? S.gratitudeTemplate : '',
    mood: null,
    promptId: kind === 'reflection' ? randomPrompt().id : null,
  };
}

function formOf(entry: JournalEntryRow): EntryForm {
  return { kind: entry.kind, title: entry.title ?? '', body: entry.body ?? '', mood: isMoodLevel(entry.mood) ? entry.mood : null, promptId: entry.prompt_id };
}

function sameForm(a: EntryForm, b: EntryForm): boolean {
  return a.kind === b.kind && a.title === b.title && a.body === b.body && a.mood === b.mood && (a.kind !== 'reflection' || a.promptId === b.promptId);
}

export type NewEntryEditorProps = { kind: JournalKind };

/** `private/new?kind=`: a fresh page; its id is made now, so a double tap on Save writes one entry. */
export function NewEntryEditor({ kind }: NewEntryEditorProps) {
  const [id] = useState(newId);
  const [initial] = useState(() => startingForm(kind));
  return <EntryFormScreen id={id} initial={initial} saved={null} />;
}

export type EditEntryEditorProps = { id: string };

/** `private/[id]`: an existing page, loaded, then edited in place. */
export function EditEntryEditor({ id }: EditEntryEditorProps) {
  const entry = useEntry(id);
  if (entry.isPending) return <LoadingState />;
  if (entry.isError) return <ErrorState onRetry={() => void entry.refetch()} />;
  if (!entry.data) return <NotFoundState icon="notebook-pen" title={S.notFoundTitle} message={S.notFoundMessage} />;
  return <EntryFormScreen key={entry.data.id} id={entry.data.id} initial={formOf(entry.data)} saved={entry.data} />;
}

type EntryFormScreenProps = {
  id: string;
  initial: EntryForm;
  /** The saved row when editing (sharing and Remove need it); null for a new entry. */
  saved: JournalEntryRow | null;
};

function EntryFormScreen({ id, initial, saved }: EntryFormScreenProps) {
  const navigation = useNavigation();
  const screen = useRef<ScreenHandle>(null);
  const bodyField = useRef<HostInstance>(null);
  const save = useSaveEntry();
  const remove = useRemoveEntry();
  const [form, setForm] = useState(initial);
  // What Save last wrote: an edit compares against it, so a saved form isn't "dirty".
  const [base, setBase] = useState(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [pickingPrompt, setPickingPrompt] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [blocked, setBlocked] = useState<Parameters<typeof navigation.dispatch>[0] | null>(null);

  const dirty = !sameForm(form, base);
  const errors: EntryErrors = showErrors ? validateEntry(form) : {};
  const prompt = form.kind === 'reflection' ? promptById(form.promptId) : null;

  usePreventRemove(dirty && !leaving, ({ data }) => setBlocked(data.action));

  // Leaving after Save, Remove or Discard: once the guard is off, go back (or finish the blocked action).
  useEffect(() => {
    if (!leaving) return;
    if (blocked) navigation.dispatch(blocked);
    else if (router.canGoBack()) router.back();
  }, [leaving, blocked, navigation]);

  const update = (patch: Partial<EntryForm>) => setForm((current) => ({ ...current, ...patch }));

  const changeKind = (kind: JournalKind) => {
    setForm((current) => ({
      ...current,
      kind,
      // An empty page takes the new kind's starting words; written words are never replaced.
      body: kind === 'gratitude' && !current.body.trim() ? S.gratitudeTemplate : current.body === S.gratitudeTemplate && kind !== 'gratitude' ? '' : current.body,
      promptId: kind === 'reflection' ? (current.promptId ?? randomPrompt().id) : current.promptId,
    }));
  };

  const submit = () => {
    const found = validateEntry(form);
    if (found.body) {
      setShowErrors(true);
      screen.current?.reveal(bodyField.current);
      return;
    }
    save.mutate(entryRowFromDraft(id, form), {
      onSuccess: () => {
        if (!saved) track('journal_entry_saved', { kind: form.kind });
        setBase(form);
        setLeaving(true);
      },
    });
  };

  const confirmRemoval = () => {
    remove.mutate(id, {
      onSuccess: () => {
        setConfirmRemove(false);
        setLeaving(true);
      },
    });
  };

  const written = saved ? formatDate(localDay(new Date(saved.created_at))) : null;

  return (
    <>
      <Stack.Screen options={{ title: saved ? S.editTitle : S.newTitle(form.kind) }} />
      <Screen
        ref={screen}
        footer={
          <FormActions>
            <Button title={S.save} icon="check" loading={save.isPending} onPress={submit} />
            {saved && <Button title={S.remove} variant="danger" onPress={() => setConfirmRemove(true)} />}
          </FormActions>
        }>
        {save.isError && <Notice tone="danger" message={S.saveFailed} />}
        {remove.isError && <Notice tone="danger" message={S.removeFailed} />}

        <ChipSelect label={S.kindLabel} options={KIND_OPTIONS} value={form.kind} onChange={changeKind} />

        {form.kind === 'reflection' && (
          <Card tone="backgroundSecondary" style={styles.prompt}>
            <ThemedText type="overline" themeColor="textSecondary">
              {S.promptLabel.toUpperCase()}
            </ThemedText>
            <ThemedText type="special">{prompt?.text ?? ''}</ThemedText>
            <View style={styles.promptActions}>
              <Button title={S.anotherPrompt} icon="shuffle" variant="secondary" size="small" onPress={() => update({ promptId: randomPrompt(form.promptId).id })} />
              <Button title={S.choosePrompt} icon="book-open" variant="ghost" size="small" onPress={() => setPickingPrompt(true)} />
            </View>
          </Card>
        )}

        <TextField
          label={S.titleLabel}
          placeholder={form.kind === 'gratitude' ? S.gratitudeHeading : S.titlePlaceholder}
          value={form.title}
          onChangeText={(title) => update({ title })}
          returnKeyType="next"
          maxLength={120}
        />

        <View ref={bodyField}>
          <TextField
            label={S.bodyLabel}
            placeholder={S.bodyPlaceholder}
            value={form.body}
            onChangeText={(body) => update({ body })}
            multiline
            autoFocus={!saved && form.kind !== 'reflection'}
            error={errors.body ?? null}
          />
        </View>

        <View style={styles.mood}>
          <View style={styles.moodLabel}>
            <ThemedText type="label" themeColor="textSecondary">
              {S.moodLabel}
            </ThemedText>
            <ThemedText type="caption" themeColor="textTertiary">
              {S.moodHint}
            </ThemedText>
          </View>
          <MoodScale value={isMoodLevel(form.mood) ? form.mood : null} accessibilityLabel={S.moodLabel} onChange={(mood) => update({ mood })} onClear={() => update({ mood: null })} />
        </View>

        {saved && <ShareEntry entry={saved} dirty={dirty} />}
        {written && (
          <ThemedText type="date" themeColor="textSecondary">
            {S.written(written)}
          </ThemedText>
        )}
      </Screen>

      <PromptPicker
        visible={pickingPrompt}
        value={form.promptId}
        onCancel={() => setPickingPrompt(false)}
        onDone={(promptId) => {
          update({ promptId });
          setPickingPrompt(false);
        }}
      />
      <ConfirmationDialog
        visible={confirmRemove}
        title={S.removeTitle}
        message={S.removeMessage}
        confirmLabel={S.removeConfirm}
        destructive
        busy={remove.isPending}
        onConfirm={confirmRemoval}
        onCancel={() => setConfirmRemove(false)}
      />
      <ConfirmationDialog
        visible={blocked !== null && !leaving}
        title={S.discardTitle}
        message={S.discardMessage}
        confirmLabel={S.discardConfirm}
        cancelLabel={S.keepEditing}
        destructive
        onConfirm={() => setLeaving(true)}
        onCancel={() => setBlocked(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  prompt: {
    gap: Spacing.two,
  },
  promptActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  mood: {
    gap: Spacing.two,
  },
  moodLabel: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
});
