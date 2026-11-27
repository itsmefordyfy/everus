import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useMyMemberId } from '@/features/couple';
import { isoWeek } from '@/lib/dates';

import { checkinRows, memoriesForSearch, momentDays, yearMoments } from '../api/companion-repo';
import { useCheckinConsent } from '../hooks/use-companion';
import { CAPS, DRAFT_KINDS, DRAFT_TONES, type CompanionRequest, type DraftKind, type DraftTone } from '../lib/protocol';
import { checkinPairs, checkinSummaryRequest, memorySearchRequest, recapRequest, yearsWithMoments } from '../lib/request-builders';
import { askSummaries, companionStrings as strings } from '../strings';

export type ModeFormProps = {
  /** Sends the request; `shown` is what the person's bubble says. */
  onSubmit: (request: CompanionRequest, shown: string) => void;
  busy: boolean;
  partnerName: string | null;
};

const f = strings.form;

function Submit({ busy, onPress, title = f.send, disabled }: { busy: boolean; onPress: () => void; title?: string; disabled?: boolean }) {
  return <Button title={title} icon="sparkles" loading={busy} disabled={disabled} onPress={onPress} />;
}

function DraftForm({ onSubmit, busy }: ModeFormProps) {
  const [kind, setKind] = useState<DraftKind>('message');
  const [tone, setTone] = useState<DraftTone>('gentle');
  const [intent, setIntent] = useState('');
  const [context, setContext] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const missing = intent.trim() === '';
  return (
    <>
      <ChipSelect label={f.kindLabel} options={DRAFT_KINDS.map((value) => ({ value, label: f.kinds[value] }))} value={kind} onChange={setKind} />
      <TextField label={f.intentLabel} placeholder={f.intentPlaceholder} value={intent} onChangeText={setIntent} multiline maxLength={CAPS.intent} error={showErrors && missing ? f.required : null} />
      <ChipSelect label={f.toneLabel} options={DRAFT_TONES.map((value) => ({ value, label: f.tones[value] }))} value={tone} onChange={setTone} wrap />
      <TextField label={f.contextLabel} placeholder={f.contextPlaceholder} value={context} onChangeText={setContext} multiline maxLength={CAPS.context} />
      <Submit
        busy={busy}
        onPress={() => {
          if (missing) return setShowErrors(true);
          const request: CompanionRequest = { mode: 'draft', kind, tone, intent: intent.trim(), ...(context.trim() ? { context: context.trim() } : {}) };
          onSubmit(request, askSummaries.draft(kind, tone, intent.trim()));
        }}
      />
    </>
  );
}

function StartersForm({ onSubmit, busy }: ModeFormProps) {
  const [theme, setTheme] = useState<string | null>(f.themes[0]);
  const [custom, setCustom] = useState('');
  const chosen = custom.trim() || theme;
  return (
    <>
      <ChipSelect
        label={f.themeLabel}
        options={f.themes.map((value) => ({ value, label: value }))}
        value={custom.trim() ? null : theme}
        onChange={(value) => {
          setTheme(value);
          setCustom('');
        }}
        wrap
      />
      <TextField label={f.themeCustomLabel} placeholder={f.themePlaceholder} value={custom} onChangeText={setCustom} maxLength={CAPS.theme} />
      <Submit busy={busy} disabled={!chosen} onPress={() => chosen && onSubmit({ mode: 'starters', theme: chosen }, askSummaries.starters(chosen))} />
    </>
  );
}

function DateIdeasForm({ onSubmit, busy }: ModeFormProps) {
  const [budget, setBudget] = useState('');
  const [place, setPlace] = useState('');
  const [interests, setInterests] = useState('');
  const [availability, setAvailability] = useState('');
  return (
    <>
      <TextField label={f.budgetLabel} placeholder={f.budgetPlaceholder} value={budget} onChangeText={setBudget} maxLength={CAPS.budget} />
      <TextField label={f.placeLabel} placeholder={f.placePlaceholder} value={place} onChangeText={setPlace} maxLength={CAPS.place} />
      <TextField label={f.interestsLabel} placeholder={f.interestsPlaceholder} value={interests} onChangeText={setInterests} maxLength={CAPS.interest * CAPS.interests} />
      <TextField label={f.availabilityLabel} placeholder={f.availabilityPlaceholder} value={availability} onChangeText={setAvailability} maxLength={CAPS.availability} />
      <Submit
        busy={busy}
        onPress={() => {
          const list = interests
            .split(/[,;\n]/)
            .map((item) => item.trim().slice(0, CAPS.interest))
            .filter(Boolean)
            .slice(0, CAPS.interests);
          const request: CompanionRequest = {
            mode: 'date_ideas',
            interests: list,
            ...(budget.trim() ? { budget: budget.trim() } : {}),
            ...(place.trim() ? { place: place.trim() } : {}),
            ...(availability.trim() ? { availability: availability.trim() } : {}),
          };
          onSubmit(request, askSummaries.dateIdeas([budget.trim(), place.trim(), list.join(', '), availability.trim()].filter(Boolean)));
        }}
      />
    </>
  );
}

function GiftsForm({ onSubmit, busy }: ModeFormProps) {
  const [preferences, setPreferences] = useState('');
  const [budget, setBudget] = useState('');
  const [occasion, setOccasion] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const missing = preferences.trim() === '';
  return (
    <>
      <TextField label={f.preferencesLabel} placeholder={f.preferencesPlaceholder} value={preferences} onChangeText={setPreferences} multiline maxLength={CAPS.preferences} error={showErrors && missing ? f.required : null} />
      <TextField label={f.budgetLabel} placeholder={f.budgetPlaceholder} value={budget} onChangeText={setBudget} maxLength={CAPS.budget} />
      <TextField label={f.occasionLabel} placeholder={f.occasionPlaceholder} value={occasion} onChangeText={setOccasion} maxLength={CAPS.occasion} />
      <Submit
        busy={busy}
        onPress={() => {
          if (missing) return setShowErrors(true);
          const request: CompanionRequest = { mode: 'gifts', preferences: preferences.trim(), ...(budget.trim() ? { budget: budget.trim() } : {}), ...(occasion.trim() ? { occasion: occasion.trim() } : {}) };
          onSubmit(request, askSummaries.gifts(preferences.trim()));
        }}
      />
    </>
  );
}

function CheckinForm({ onSubmit, busy, partnerName }: ModeFormProps) {
  const me = useMyMemberId();
  const week = isoWeek(new Date());
  const consent = useCheckinConsent();
  const rows = useDbQuery(queryKeys.answers(`checkin:${week}`), (db) => checkinRows(week, db));
  const pairs = rows.data ? checkinPairs(rows.data, week, me) : [];
  const built = consent.status ? checkinSummaryRequest(consent.status, week, pairs) : null;
  if (!consent.status || rows.isPending) return null;
  if (built === 'needs_consent') {
    return (
      <>
        <Notice tone="info" message={consent.status.me === 'yes' ? strings.checkin.waitingPartner(partnerName ?? strings.consent.partnerFallback) : strings.checkin.needsBoth} />
        <Button title={strings.checkin.turnOn} variant="secondary" icon="shield" onPress={() => router.push('/companion/consent' as Href)} />
      </>
    );
  }
  if (built === 'nothing' || built === null) {
    return (
      <>
        <Notice tone="info" message={strings.checkin.nothing} />
        <Button title={strings.checkin.goCheckin} variant="secondary" icon="hand-heart" onPress={() => router.push('/connect/checkin' as Href)} />
      </>
    );
  }
  return <Submit busy={busy} title={strings.modes.checkin_summary.title} onPress={() => onSubmit(built, askSummaries.checkin(week))} />;
}

function MemorySearchForm({ onSubmit, busy }: ModeFormProps) {
  const [question, setQuestion] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const memories = useDbQuery(queryKeys.table('memories', 'evy-search'), (db) => memoriesForSearch(db));
  if (memories.isPending) return null;
  if ((memories.data ?? []).length === 0) {
    return (
      <>
        <Notice tone="info" message={strings.memory.none} />
        <Button title={strings.memory.addMemory} variant="secondary" icon="plus" onPress={() => router.push('/memory/new' as Href)} />
      </>
    );
  }
  const missing = question.trim() === '';
  return (
    <>
      <TextField label={f.questionLabel} placeholder={f.questionPlaceholder} value={question} onChangeText={setQuestion} maxLength={CAPS.question} error={showErrors && missing ? f.required : null} />
      <Submit
        busy={busy}
        onPress={() => {
          const request = memorySearchRequest(question, memories.data ?? []);
          if (!request) return setShowErrors(true);
          onSubmit(request, askSummaries.memory(request.question));
        }}
      />
    </>
  );
}

function RecapForm({ onSubmit, busy }: ModeFormProps) {
  const days = useDbQuery(queryKeys.table('memories', 'evy-years'), (db) => momentDays(db));
  const years = days.data ? yearsWithMoments(days.data.memories, days.data.milestones) : [];
  const [picked, setPicked] = useState<string | null>(null);
  const year = picked ?? (years[0] !== undefined ? String(years[0]) : null);
  const moments = useDbQuery(queryKeys.table('memories', 'evy-year', year), (db) => (year ? yearMoments(Number(year), db) : Promise.resolve(null)));
  if (days.isPending) return null;
  if (years.length === 0) {
    return (
      <>
        <Notice tone="info" message={strings.memory.none} />
        <Button title={strings.memory.addMemory} variant="secondary" icon="plus" onPress={() => router.push('/memory/new' as Href)} />
      </>
    );
  }
  const request = year && moments.data ? recapRequest(Number(year), moments.data.memories, moments.data.milestones) : null;
  return (
    <>
      <ChipSelect label={f.yearLabel} options={years.map((value) => ({ value: String(value), label: String(value) }))} value={year} onChange={setPicked} wrap />
      {moments.isSuccess && !request && <Notice tone="info" message={strings.recap.none} />}
      <Submit busy={busy} disabled={!request} onPress={() => request && onSubmit(request, askSummaries.recap(request.year))} />
    </>
  );
}

const FORMS = {
  draft: DraftForm,
  starters: StartersForm,
  date_ideas: DateIdeasForm,
  gifts: GiftsForm,
  checkin_summary: CheckinForm,
  memory_search: MemorySearchForm,
  recap: RecapForm,
} as const;

export type StructuredMode = keyof typeof FORMS;

/** The inputs for one structured mode, on a card under Evy's opening line. */
export function ModeForm({ mode, ...props }: ModeFormProps & { mode: StructuredMode }) {
  const Form = FORMS[mode];
  return (
    <Card style={styles.card}>
      <View style={styles.fields}>
        <Form {...props} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  fields: {
    gap: Spacing.three,
  },
});
