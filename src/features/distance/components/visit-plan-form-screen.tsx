import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CurrencyPicker } from '@/components/currency-picker';
import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { DateField } from '@/components/ui/date-field';
import { FormSection } from '@/components/ui/form-section';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Toggle } from '@/components/ui/toggle';
import type { VisitPlanRow } from '@/db/schema';
import { Spacing } from '@/constants/theme';
import { useDbMutation } from '@/db/use-db-mutation';
import { useMyMemberId } from '@/features/couple';
import { useDiscardGuard } from '@/features/notes';
import { currencySymbol } from '@/features/plans/lib/money';
import { phoneCurrency } from '@/features/plans/lib/phone-currency';
import { PlusGate } from '@/features/subscription';
import { track } from '@/lib/analytics';
import { newId } from '@/lib/id';

import { deleteVisitPlan, saveVisitPlan } from '../api/visit-plans';
import { useVisitPlan } from '../hooks/use-visit-plans';
import { COST_LABEL_MAX, FLIGHT_NOTES_MAX, NOTE_MAX, PLACE_MAX, draftFromVisit, hasVisitErrors, validateVisit, visitDraftsDiffer, visitRowFromDraft, type VisitPlanDraft } from '../lib/visit-plan-form';
import { isCreator, type TravelerChoice } from '../lib/visit-plans';
import { DISTANCE_STRINGS } from '../strings';

const S = DISTANCE_STRINGS.plannerForm;
const P = DISTANCE_STRINGS.planner;

export type VisitPlanFormScreenProps = {
  /** The plan to edit; none is a new one. */
  editId?: string | null;
  /** A new plan's first day (the countdown's day, when there is one). */
  start?: string | null;
};

/**
 * Plan a visit, or with `editId` edit or remove one. A new plan is part of EverUs Pro (the screen is behind the gate); a saved one
 * can always be edited and removed, so a plan that lapses never traps what the two of you planned.
 */
export function VisitPlanFormScreen({ editId, start }: VisitPlanFormScreenProps) {
  if (editId) return <EditVisit id={editId} />;
  return (
    <PlusGate feature="visit_planner">
      <VisitForm plan={null} start={start ?? null} />
    </PlusGate>
  );
}

function EditVisit({ id }: { id: string }) {
  const plan = useVisitPlan(id);
  if (plan.isPending) return <LoadingState />;
  if (plan.isError) return <ErrorState message={P.errorBody} onRetry={() => void plan.refetch()} illustration={<Evy pose="sorry" size={120} />} />;
  if (!plan.data) return <NotFoundState icon="plane" title={P.notFound} message={P.notFoundBody} />;
  return <VisitForm plan={plan.data} start={null} />;
}

function VisitForm({ plan, start }: { plan: VisitPlanRow | null; start: string | null }) {
  const router = useRouter();
  const me = useMyMemberId();
  // One id per form, made when it opens: a double tap or a retry saves the same plan.
  const [id] = useState(() => plan?.id ?? newId());
  const [initial] = useState<VisitPlanDraft>(() => draftFromVisit(plan, me, phoneCurrency(), { startsOn: start }));
  const [draft, setDraft] = useState<VisitPlanDraft>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [removing, setRemoving] = useState(false);
  // Set once saved or removed: the guard is off on the next render, and only then does the screen leave.
  const [done, setDone] = useState(false);
  const guard = useDiscardGuard(visitDraftsDiffer(draft, initial) && !done, DISTANCE_STRINGS.dirty);
  useEffect(() => {
    if (done) router.back();
  }, [done, router]);

  const save = useDbMutation(async (row: Record<string, unknown>) => {
    await saveVisitPlan(row);
  });
  const remove = useDbMutation(async () => {
    await deleteVisitPlan(id);
  });

  const errors = validateVisit(draft);
  const visible = showErrors ? errors : {};
  const set = (changes: Partial<VisitPlanDraft>) => setDraft((current) => ({ ...current, ...changes }));

  const onSave = () => {
    if (hasVisitErrors(errors)) {
      setShowErrors(true);
      return;
    }
    // A plan I'm editing keeps its maker, so "Me" and "My partner" stay relative to whoever made it.
    const row = visitRowFromDraft(draft, id, plan ? isCreator(plan, me) : true);
    save.mutate(row, {
      onSuccess: () => {
        // Booleans only: never the places, the notes, the flight text or the amount.
        if (!plan) track('visit_plan_added', { booked: draft.booked, has_flight_notes: draft.flightNotes.trim() !== '', has_cost: row.cost_cents !== null });
        setDone(true);
      },
    });
  };

  const travelers: { value: TravelerChoice; label: string }[] = [
    { value: 'me', label: S.me },
    { value: 'partner', label: S.partner },
    { value: 'both', label: S.both },
  ];

  return (
    <>
      <Stack.Screen options={{ title: plan ? S.editTitle : S.newTitle }} />
      <Screen keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" footer={<Button title={S.save} icon="check" onPress={onSave} loading={save.isPending} />}>
        {save.isError && <Notice tone="danger" message={S.saveFailed} />}
        {remove.isError && <Notice tone="danger" message={P.removeFailed} />}

        <FormSection title={S.when}>
          <DateField
            label={S.startsOn}
            placeholder={S.startsOnPlaceholder}
            value={draft.startsOn}
            onChange={(startsOn) => set({ startsOn, endsOn: startsOn && draft.endsOn && draft.endsOn < startsOn ? null : draft.endsOn })}
            error={visible.startsOn ? S.startsOnRequired : null}
          />
          <DateField
            label={S.endsOn}
            placeholder={S.endsOnPlaceholder}
            clearLabel={S.clearDate}
            value={draft.endsOn}
            onChange={(endsOn) => set({ endsOn })}
            minimumDate={draft.startsOn ?? undefined}
            initialDate={draft.startsOn ?? undefined}
            error={visible.endsOn ? S.endsOnInvalid : null}
          />
        </FormSection>

        <FormSection title={S.who}>
          <ChipSelect label={S.who} options={travelers} value={draft.traveler} onChange={(traveler) => set({ traveler })} wrap />
        </FormSection>

        <FormSection title={S.where}>
          <TextField label={S.from} value={draft.fromPlace} onChangeText={(fromPlace) => set({ fromPlace })} placeholder={S.fromPlaceholder} autoCapitalize="words" maxLength={PLACE_MAX} returnKeyType="next" />
          <TextField label={S.to} value={draft.toPlace} onChangeText={(toPlace) => set({ toPlace })} placeholder={S.toPlaceholder} autoCapitalize="words" maxLength={PLACE_MAX} returnKeyType="next" />
          <TextField
            label={S.flight}
            hint={S.flightHint}
            value={draft.flightNotes}
            onChangeText={(flightNotes) => set({ flightNotes })}
            placeholder={S.flightPlaceholder}
            multiline
            maxLength={FLIGHT_NOTES_MAX}
            error={visible.flightNotes ? S.flightTooLong : null}
          />
        </FormSection>

        <FormSection title={S.cost} footer={S.costHint}>
          <TextField label={S.costAmount} value={draft.cost} onChangeText={(cost) => set({ cost })} numeric="decimal" placeholder="0" suffix={currencySymbol(draft.currency)} error={visible.cost ? S.costInvalid : null} />
          <CurrencyPicker label={S.currency} value={draft.currency} onChange={(currency) => set({ currency })} phoneCurrency={phoneCurrency()} error={visible.currency ? S.currencyInvalid : null} />
          <TextField label={S.costLabel} value={draft.costLabel} onChangeText={(costLabel) => set({ costLabel })} placeholder={S.costLabelPlaceholder} maxLength={COST_LABEL_MAX} />
        </FormSection>

        <FormSection title={S.status} footer={S.bookedHint}>
          <View style={styles.toggleRow}>
            <ThemedText type="cardTitle" style={styles.toggleTitle}>
              {S.booked}
            </ThemedText>
            <Toggle value={draft.booked} onValueChange={(booked) => set({ booked })} accessibilityLabel={S.booked} />
          </View>
        </FormSection>

        <FormSection title={S.note}>
          <TextField label={S.note} labelHidden value={draft.note} onChangeText={(note) => set({ note })} placeholder={S.notePlaceholder} multiline maxLength={NOTE_MAX} />
        </FormSection>

        {plan && <Button title={P.remove} variant="danger" icon="trash-2" onPress={() => setRemoving(true)} />}
      </Screen>

      {guard}
      <ConfirmationDialog
        visible={removing}
        title={P.removeTitle}
        message={P.removeBody}
        confirmLabel={P.removeConfirm}
        destructive
        busy={remove.isPending}
        onCancel={() => setRemoving(false)}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              setRemoving(false);
              setDone(true);
            },
            onError: () => setRemoving(false),
          })
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  toggleTitle: {
    flex: 1,
  },
});
