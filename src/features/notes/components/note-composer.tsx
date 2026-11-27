import { Stack, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { DateTimeField } from '@/components/ui/date-time-field';
import { FormSection } from '@/components/ui/form-section';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { Toggle } from '@/components/ui/toggle';
import { Spacing } from '@/constants/theme';
import { track } from '@/lib/analytics';
import { todayISO } from '@/lib/calendar';
import { successFeedback } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { keepFile, keepPhoto } from '@/lib/media';

import { notifyPartner } from '@/features/notify';
import { ProNote, useRequirePlus } from '@/features/subscription';

import { sendNote } from '../api/notes';
import { NOTE_TEMPLATES, OCCASIONS, firstLine, groupOfLine, isTemplate, nextLine, withLine, type Occasion } from '../content/templates';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { usePartner } from '../hooks/use-partner';
import { defaultDeliverAt, hasErrors, noteRowFrom, storedKind, validateNote, type NoteDraft, type WrittenKind } from '../lib/compose';
import { DEFAULT_ENVELOPE, envelopeParts, isDefaultEnvelope, appliedEnvelope } from '../lib/envelope-style';
import { showNoteSentAfterClose } from '../lib/note-sent-signal';
import { NOTE_ROUTES } from '../lib/routes';
import { NOTES_STRINGS } from '../strings';
import { BackgroundPhotoPicker } from './background-photo-picker';
import { EnvelopePicker } from './envelope-picker';
import { EvyNoteWriter } from './evy-note-writer';
import { LetterPaper } from './letter-paper';
import { salutation } from './love-note-card';
import { PhotoAttachment } from './photo-attachment';
import { ThemePicker } from './theme-picker';
import { VoiceRecorder } from './voice-recorder';

export type NoteComposerProps = {
  /** `good_morning` / `good_night` start from a gentle template; anything else is a letter. */
  kind?: string;
  /** An appreciation prompt (Connect's appreciation screen) to start the letter from. */
  prompt?: string;
};

const S = NOTES_STRINGS.compose;
const KINDS: readonly WrittenKind[] = ['note', 'good_morning', 'good_night'];

function startingKind(kind: string | undefined): WrittenKind {
  return KINDS.includes(kind as WrittenKind) ? (kind as WrittenKind) : 'note';
}

function startingBody(kind: WrittenKind, prompt: string | undefined): string {
  if (prompt?.trim()) return `${prompt.trim()} `;
  return kind === 'note' ? '' : NOTE_TEMPLATES[kind][0];
}

/**
 * Writing a love note: a letter, good morning or good night (with a gentle starting line), an optional photo or voice
 * note, and "send later". Saved with one id made when the form opens, so a double tap can't send it twice.
 */
export function NoteComposer({ kind, prompt }: NoteComposerProps) {
  const partner = usePartner();
  const [formId] = useState(newId);
  const initialKind = startingKind(kind);
  const [initialBody] = useState(() => startingBody(initialKind, prompt));
  const [draft, setDraft] = useState<NoteDraft>(() => ({
    kind: initialKind,
    body: initialBody,
    photo: null,
    voice: null,
    scheduled: false,
    deliverAt: defaultDeliverAt(new Date()),
    theme: 'plain',
    background: null,
    envelope: DEFAULT_ENVELOPE,
  }));
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [attach, setAttach] = useState<'photo' | 'voice' | null>(null);
  // The occasion the writer started from ("Miss you"), so "Another line" keeps walking that group.
  const [occasion, setOccasion] = useState<Occasion | null>(null);

  const update = (patch: Partial<NoteDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const gate = useRequirePlus();
  const extrasLocked = gate.locked('notes');
  const errors = validateNote(draft, new Date());
  const dirty = !saved && (draft.body.trim() !== initialBody.trim() || !!draft.photo || !!draft.voice || !!draft.background);
  const guard = useDiscardGuard(dirty, { title: S.discardTitle, message: S.discardMessage, discard: S.discard, keep: S.keepWriting });

  // Leave once the save has rendered (the guard is off by then), so closing doesn't ask "Discard?".
  useEffect(() => {
    if (!saved) return;
    if (router.canGoBack()) router.back();
    else router.replace(NOTE_ROUTES.inbox);
  }, [saved]);

  const chooseKind = (next: WrittenKind) => {
    const keepWords = draft.body.trim() !== '' && !isTemplate(draft.body);
    setOccasion(null);
    update({ kind: next, body: keepWords ? draft.body : next === 'note' ? '' : NOTE_TEMPLATES[next][0] });
  };

  const chooseOccasion = (next: Occasion) => {
    setOccasion(next);
    update({ body: withLine(draft.body, firstLine(next)) });
  };

  // "Another line" walks the group the words came from, only while they are still ours untouched (never over the writer's own).
  const lineGroup = groupOfLine(draft.body) ?? occasion ?? (draft.kind !== 'note' ? draft.kind : null);
  const canSwapLine = !!lineGroup && (draft.body.trim() === '' || isTemplate(draft.body));

  const save = async () => {
    if (saving || recording) return;
    const now = new Date();
    if (hasErrors(validateNote(draft, now))) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const media = draft.voice ? keepFile(draft.voice.uri, 'notes', 'm4a') : draft.photo ? (await keepPhoto(draft.photo, 'notes')).stored : null;
      const background = draft.background ? (await keepPhoto(draft.background, 'notes')).stored : null;
      // Pro's seal colour, monogram and paper: a Free sender (or a plan that lapsed while writing) sends the default envelope, which
      // stores and sends nothing extra.
      const envelopeAllowed = gate.allowed('seal_styles');
      await sendNote(noteRowFrom(draft, { id: formId, media, toMember: partner.memberId, background, envelopeAllowed }));
      track('note_sent', { kind: storedKind(draft), scheduled: draft.scheduled, with_media: !!(media || background) });
      const sentEnvelope = appliedEnvelope(draft.envelope ?? DEFAULT_ENVELOPE, envelopeAllowed);
      if (!isDefaultEnvelope(sentEnvelope)) track('envelope_style_set', envelopeParts(sentEnvelope));
      successFeedback();
      // The sheet closes at once (the note is saved); a note the partner can read now gets a short push, and "Love note
      // sent" shows over the screen beneath once the sheet is gone and the push has answered. One for later says nothing.
      const closedAt = Date.now();
      setSaved(true);
      if (!draft.scheduled) {
        const partnerName = partner.name;
        const linked = partner.linked;
        void notifyPartner('note', { url: `/notes/${formId}` }).then((result) => {
          if (linked) showNoteSentAfterClose({ partnerName, notified: result === 'sent' }, closedAt);
        });
      }
    } catch {
      setSaveError(S.errors.save);
      setSaving(false);
    }
  };

  const errorText = (key: keyof typeof S.errors | undefined) => (showErrors && key ? S.errors[key] : null);
  const actionTitle = draft.scheduled ? S.schedule : S.send;

  return (
    <>
      <Stack.Screen options={{ title: S.title }} />
      <Screen footer={<Button title={actionTitle} icon={draft.scheduled ? 'clock' : 'send'} loading={saving} disabled={recording} onPress={() => void save()} />}>
        {!partner.linked && <Notice tone="info" message={NOTES_STRINGS.solo(partner.name)} />}

        <ChipSelect<WrittenKind>
          label={S.kindLabel}
          value={draft.kind}
          onChange={chooseKind}
          options={KINDS.map((value) => ({ value, label: S.kinds[value], icon: value === 'note' ? 'mail' : value === 'good_morning' ? 'sun' : 'moon' }))}
        />

        <ChipSelect<Occasion | ''>
          label={S.starters.label}
          value={occasion ?? ''}
          onChange={(next) => next && chooseOccasion(next)}
          options={OCCASIONS.map((value) => ({ value, label: S.starters.occasions[value] }))}
        />

        {prompt?.trim() ? (
          <View style={styles.prompt}>
            <ThemedText type="overline" themeColor="textSecondary">
              {S.prompt.toUpperCase()}
            </ThemedText>
            <ThemedText type="special">{prompt.trim()}</ThemedText>
          </View>
        ) : null}

        <ThemePicker value={draft.background ? 'plain' : (draft.theme ?? 'plain')} onChange={(theme) => update({ theme, background: null })} />
        <BackgroundPhotoPicker value={draft.background ?? null} onChange={(background) => update(background ? { background, theme: 'plain' } : { background: null })} />

        <LetterPaper spacious theme={draft.theme} photoUri={draft.background}>
          <ThemedText type="special">{salutation(draft.kind, partner.name)}</ThemedText>
          <TextField
            bare
            label={S.bodyLabel}
            labelHidden
            multiline
            value={draft.body}
            onChangeText={(body) => update({ body })}
            placeholder={S.bodyPlaceholder}
            error={errorText(errors.body)}
            style={styles.body}
          />
          <ThemedText type="date" themeColor="textSecondary" style={styles.signature}>
            {NOTES_STRINGS.signature(partner.myName)}
          </ThemedText>
        </LetterPaper>
        {canSwapLine && lineGroup && <Button title={S.anotherLine} icon="shuffle" variant="ghost" size="small" onPress={() => update({ body: nextLine(lineGroup, draft.body) })} />}

        <EvyNoteWriter kind={draft.kind} partnerName={partner.linked ? partner.name : null} body={draft.body} onChangeBody={(body) => update({ body })} />

        <EnvelopePicker
          value={draft.envelope ?? DEFAULT_ENVELOPE}
          onChange={(envelope) => update({ envelope })}
          myName={partner.myName}
          partnerName={partner.name}
          letterTheme={draft.background ? 'plain' : (draft.theme ?? 'plain')}
          salutation={salutation(draft.kind, partner.name)}
        />

        <FormSection title={S.attach} footer={extrasLocked ? S.attachLocked : S.photoOrVoice}>
          {extrasLocked ? (
            // Free sees the same two buttons, each with a small lock; a tap opens the paywall (no separate tag or link).
            <View style={styles.attachRow}>
              <View style={styles.attachCell}>
                <Button title={S.addPhoto} icon="image" variant="secondary" locked onPress={() => gate.requirePlus('notes')} />
              </View>
              <View style={styles.attachCell}>
                <Button title={S.addVoice} icon="mic" variant="secondary" locked onPress={() => gate.requirePlus('notes')} />
              </View>
            </View>
          ) : draft.photo || attach === 'photo' ? (
            <PhotoAttachment
              value={draft.photo}
              onChange={(photo) => {
                update({ photo, voice: null });
                if (!photo) setAttach(null);
              }}
            />
          ) : draft.voice || attach === 'voice' ? (
            <VoiceRecorder
              value={draft.voice}
              onRecordingChange={setRecording}
              onChange={(voice) => {
                update({ voice, photo: null });
                if (!voice) setAttach(null);
              }}
            />
          ) : (
            <View style={styles.attachRow}>
              <View style={styles.attachCell}>
                <PhotoAttachment value={null} onChange={(photo) => update({ photo, voice: null })} />
              </View>
              <View style={styles.attachCell}>
                <Button title={S.addVoice} icon="mic" variant="secondary" onPress={() => setAttach('voice')} />
              </View>
            </View>
          )}
        </FormSection>

        <FormSection title={S.sendLater} footer={S.sendLaterHint(partner.name)}>
          <View style={styles.toggleRow}>
            <View style={styles.flex}>
              <ThemedText type="body">{S.sendLater}</ThemedText>
              {extrasLocked && !draft.scheduled && <ProNote />}
            </View>
            <Toggle value={draft.scheduled} onValueChange={(scheduled) => (scheduled ? gate.requirePlus('notes', () => update({ scheduled })) : update({ scheduled }))} accessibilityLabel={S.sendLater} />
          </View>
          {draft.scheduled && (
            <DateTimeField
              dateLabel={S.date}
              timeLabel={S.time}
              value={draft.deliverAt}
              minimumDate={todayISO()}
              onChange={(deliverAt) => update({ deliverAt })}
              error={errorText(errors.deliverAt)}
            />
          )}
        </FormSection>

        {saveError && <Notice tone="danger" message={saveError} />}
      </Screen>
      {guard}
    </>
  );
}

const styles = StyleSheet.create({
  prompt: {
    gap: Spacing.one,
  },
  body: {
    minHeight: 160,
  },
  signature: {
    textAlign: 'right',
  },
  // Photo and Voice note side by side: one choice between two, not two stacked full-width buttons.
  attachRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  attachCell: {
    flex: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 44,
  },
  flex: {
    flex: 1,
  },
});
