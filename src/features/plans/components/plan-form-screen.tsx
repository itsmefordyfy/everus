import { Stack, usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CurrencyPicker } from '@/components/currency-picker';
import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { DateField } from '@/components/ui/date-field';
import { DateTimeField } from '@/components/ui/date-time-field';
import { SharingChoice } from '@/components/ui/sharing-choice';
import { FormSection } from '@/components/ui/form-section';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Toggle } from '@/components/ui/toggle';
import { Spacing } from '@/constants/theme';
import type { PlanKind, PlanRow } from '@/db/schema';
import { useDbMutation } from '@/db/use-db-mutation';
import { track } from '@/lib/analytics';
import { localDay } from '@/lib/dates';
import { newId } from '@/lib/id';
import { useCouple, useMyMemberId } from '@/features/couple';
import { notifyPartner } from '@/features/notify';
import { canChooseSharing } from '@/lib/sharing';
import { PlusGate, ProNote, useRequirePlus } from '@/features/subscription';
import { notificationsAllowed } from '@/lib/notifications';

import { savePlan } from '../api/plans';
import { usePlan } from '../hooks/use-plans';
import { centsToInput, currencySymbol } from '../lib/money';
import { phoneCurrency } from '../lib/phone-currency';
import { defaultPlanTime, draftFromPlan, draftsDiffer, PLAN_KINDS, planRowFromDraft, targetDayTime, validatePlanDraft, type PlanDraft } from '../lib/plans';
import { plusFeatureForKind } from '../lib/plus';
import { planRoutes } from '../routes';
import { PLANS_STRINGS } from '../strings';
import { KIND_ICONS } from './plan-look';

const S = PLANS_STRINGS;

export type PlanFormScreenProps = {
  /** The collection a new plan goes in. */
  kind: PlanKind;
  /** Edits this plan instead of making one. */
  editId?: string | null;
  /** A day picked on the calendar (`YYYY-MM-DD`): the new plan is dated then. */
  day?: string | null;
};

/** New plan (`plan/new?kind=`) or edit (`plan/new?edit=<id>`): loads the plan to edit first. */
export function PlanFormScreen({ kind, editId, day }: PlanFormScreenProps) {
  if (editId) return <EditPlan id={editId} />;
  const form = <PlanForm plan={null} kind={kind} day={day ?? null} />;
  // A new trip or goal is EverUs Plus; one saved earlier stays editable whatever the plan.
  const feature = plusFeatureForKind(kind);
  return feature ? <PlusGate feature={feature}>{form}</PlusGate> : form;
}

function EditPlan({ id }: { id: string }) {
  const plan = usePlan(id);
  if (plan.isPending) return <LoadingState />;
  if (plan.isError) return <ErrorState message={S.errorBody} onRetry={() => void plan.refetch()} illustration={<Evy pose="sorry" size={120} />} />;
  if (!plan.data) return <NotFoundState icon="calendar-heart" title={S.detail.notFound} message={S.detail.notFoundBody} />;
  return <PlanForm plan={plan.data} kind={plan.data.kind} day={null} />;
}

/** Kinds whose form asks for a date and time (an outing); a goal asks for a target day; the others for none. */
const DATED: readonly PlanKind[] = ['date_idea', 'travel'];

type PlanFormProps = { plan: PlanRow | null; kind: PlanKind; day: string | null };

function PlanForm({ plan, kind, day }: PlanFormProps) {
  const router = useRouter();
  const couple = useCouple();
  const me = useMyMemberId();
  // One id per form, made when it opens: a double tap or a retry saves the same plan.
  const [id] = useState(() => plan?.id ?? newId());
  const [initial] = useState<PlanDraft>(() => {
    const draft = draftFromPlan(plan, kind, phoneCurrency(), centsToInput);
    return !plan && day ? { ...draft, when: kind === 'goal' ? targetDayTime(day) : defaultPlanTime(new Date(), day) } : draft;
  });
  const [draft, setDraft] = useState<PlanDraft>(initial);
  const [showErrors, setShowErrors] = useState(false);
  // Asking whether to discard: the blocked way out, run if they say yes.
  const [leaving, setLeaving] = useState<null | (() => void)>(null);
  // The way out once saved or discarded; run after the guard is off (a navigation in the same tick is still blocked).
  const [exit, setExit] = useState<null | (() => void)>(null);
  const save = useDbMutation(async (row: Record<string, unknown>) => {
    await savePlan(row);
    if (!plan) track('plan_created', { kind: draft.kind, has_date: !!draft.when });
  });

  const errors = validatePlanDraft(draft);
  const visibleErrors = showErrors ? errors : {};
  const dirty = draftsDiffer(draft, initial);
  const set = (changes: Partial<PlanDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const gate = useRequirePlus();
  // Changing into a Plus collection asks for Plus (staying in the plan's own collection never does).
  const chooseKind = (next: PlanKind) => {
    const feature = next === plan?.kind ? null : plusFeatureForKind(next);
    const apply = () => set({ kind: next, when: next === 'goal' && draft.when ? targetDayTime(localDay(new Date(draft.when))) : draft.when });
    if (feature) gate.requirePlus(feature, apply);
    else apply();
  };

  usePreventRemove(dirty && exit === null, ({ repeat }) => setLeaving(() => repeat));
  useEffect(() => {
    exit?.();
  }, [exit]);

  const onSave = () => {
    if (Object.keys(errors).length > 0) {
      setShowErrors(true);
      return;
    }
    const row = planRowFromDraft(draft, id, plan);
    save.mutate(row, {
      onSuccess: () => {
        // A dated plan is when reminders become useful: ask now, once, with the plan just saved as the reason.
        if (row.status === 'planned') void notificationsAllowed(true).catch(() => false);
        // A new plan, or a date newly planned, is news for the partner (a short push, never waited on); an "Only me" plan says nothing.
        if (draft.shared && (!plan || !initial.shared || (row.status === 'planned' && plan.status !== 'planned'))) void notifyPartner('plan', { url: `/plan/${id}` });
        setExit(() => (plan ? () => router.back() : () => router.replace(planRoutes.plan(id))));
      },
    });
  };

  const dated = DATED.includes(draft.kind);
  const isGoal = draft.kind === 'goal';
  const isWish = draft.kind === 'wishlist';
  const symbol = currencySymbol(draft.currency);

  return (
    <>
      <Stack.Screen options={{ title: plan ? S.form.editTitle : S.form.newTitle(draft.kind) }} />
      <Screen
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        footer={<Button title={S.form.save} icon="check" onPress={onSave} loading={save.isPending} />}>
        <View style={styles.intro}>
          <ThemedText type="special" themeColor="textSecondary">
            {S.form.titlePlaceholder(draft.kind)}
          </ThemedText>
        </View>

        {save.isError && <Notice tone="danger" message={S.form.saveFailed} />}

        <FormSection title={S.form.details}>
          <ChipSelect
            label={S.form.kind}
            value={draft.kind}
            onChange={chooseKind}
            options={PLAN_KINDS.map((value) => {
              const feature = value === plan?.kind ? null : plusFeatureForKind(value);
              return { value, label: S.kindsSingular[value], icon: feature && gate.locked(feature) ? ('lock' as const) : KIND_ICONS[value] };
            })}
            wrap
          />
          <TextField
            label={`${S.form.title(draft.kind)} ${S.form.required}`}
            value={draft.title}
            onChangeText={(title) => set({ title })}
            placeholder={S.form.titlePlaceholder(draft.kind)}
            error={visibleErrors.title ? S.form.titleRequired : null}
            autoFocus={!plan}
            returnKeyType="next"
            maxLength={120}
          />
          {!isWish && (
            <TextField label={S.form.place} value={draft.place} onChangeText={(place) => set({ place })} placeholder={S.form.placePlaceholder} maxLength={120} />
          )}
          <TextField
            label={S.form.link}
            value={draft.link}
            onChangeText={(link) => set({ link })}
            placeholder={S.form.linkPlaceholder}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            error={visibleErrors.link ? S.form.linkInvalid : null}
          />
        </FormSection>

        {(dated || isGoal) && (
          <FormSection title={S.form.whenSection}>
            {isGoal ? (
              <DateField
                label={S.form.targetDate}
                value={draft.when ? localDay(new Date(draft.when)) : null}
                placeholder={S.form.noDate}
                clearLabel={S.form.clearDate}
                onChange={(next) => set({ when: next ? targetDayTime(next) : null })}
              />
            ) : (
              <>
                <View style={styles.toggleRow}>
                  <View style={styles.flex}>
                    <ThemedText type="bodySemiBold">{S.form.setDate}</ThemedText>
                    {gate.locked('planning') && draft.when === null && <ProNote />}
                  </View>
                  {/* Giving a plan a date is full date planning (Plus); a date set earlier stays and can be changed or cleared. */}
                  <Toggle
                    value={draft.when !== null}
                    onValueChange={(on) => (on && initial.when === null ? gate.requirePlus('planning', () => set({ when: defaultPlanTime(new Date(), day) })) : set({ when: on ? defaultPlanTime(new Date(), day) : null }))}
                    accessibilityLabel={S.form.setDate}
                  />
                </View>
                {draft.when && <DateTimeField dateLabel={S.form.date} timeLabel={S.form.time} value={draft.when} onChange={(when) => set({ when })} />}
              </>
            )}
          </FormSection>
        )}

        <FormSection title={isWish ? S.form.price : S.form.budget}>
          <TextField
            label={isWish ? S.form.price : S.form.budget}
            value={draft.budget}
            onChangeText={(budget) => set({ budget })}
            numeric="decimal"
            placeholder="0"
            suffix={symbol}
            error={visibleErrors.budget ? S.form.budgetInvalid : null}
          />
          <CurrencyPicker label={S.form.currency} value={draft.currency} onChange={(currency) => set({ currency })} phoneCurrency={phoneCurrency()} />
        </FormSection>

        <FormSection title={S.form.sharingSection}>
          <SharingChoice shared={draft.shared} onChange={(shared) => set({ shared })} partnerName={couple.status === 'linked' ? (couple.partner?.name ?? null) : null} locked={!canChooseSharing(plan, me)} />
        </FormSection>

        <FormSection title={S.form.notes}>
          <TextField label={S.form.notes} labelHidden value={draft.notes} onChangeText={(notes) => set({ notes })} placeholder={S.form.notesPlaceholder} multiline maxLength={2000} />
        </FormSection>
      </Screen>

      <ConfirmationDialog
        visible={leaving !== null}
        title={S.form.discardTitle}
        message={S.form.discardBody}
        confirmLabel={S.form.discard}
        cancelLabel={S.form.keepEditing}
        destructive
        onCancel={() => setLeaving(null)}
        onConfirm={() => {
          setExit(() => leaving);
          setLeaving(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  intro: {
    paddingHorizontal: Spacing.one,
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
