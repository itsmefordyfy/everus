import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CurrencyPicker } from '@/components/currency-picker';
import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { DateField } from '@/components/ui/date-field';
import { FormSection } from '@/components/ui/form-section';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SharingChoice } from '@/components/ui/sharing-choice';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { BudgetPeriod, BudgetRow } from '@/db/schema';
import { useDbMutation } from '@/db/use-db-mutation';
import { useCouple, useMyMemberId } from '@/features/couple';
import { notifyPartner } from '@/features/notify';
import { usePlans } from '@/features/plans/hooks/use-plans';
import { currencySymbol } from '@/features/plans/lib/money';
import { phoneCurrency } from '@/features/plans/lib/phone-currency';
import { useRequirePlus } from '@/features/subscription';
import { localDay } from '@/lib/dates';
import { newId } from '@/lib/id';
import { canChooseSharing } from '@/lib/sharing';

import { saveBudget } from '../api/money';
import { useBudget, useMoney } from '../hooks/use-money';
import { useFormExit } from '../hooks/use-form-exit';
import { BUDGET_CATEGORIES, budgetDraftsDiffer, budgetRowFromDraft, draftFromBudget, hasErrors, validateBudget, type BudgetCategory, type BudgetDraft } from '../lib/forms';
import { moneyRoutes } from '../routes';
import { MONEY_STRINGS } from '../strings';
import { DiscardDialog } from './discard-dialog';
import { LimitReached } from './limit-reached';
import { CATEGORY_ICONS } from './money-look';

const S = MONEY_STRINGS;
const F = S.budgetForm;

export type BudgetFormScreenProps = {
  /** Edits this budget instead of making one. */
  editId?: string | null;
  /** The period a new budget starts as. */
  period?: BudgetPeriod;
  /** A plan a new trip budget is linked to. */
  planId?: string | null;
};

/** New budget (`money/budget-form`) or, with `?edit=<id>`, edit one: loads the budget first. */
export function BudgetFormScreen({ editId, period = 'monthly', planId = null }: BudgetFormScreenProps) {
  if (editId) return <EditBudget id={editId} />;
  return <NewBudget period={period} planId={planId} />;
}

function EditBudget({ id }: { id: string }) {
  const budget = useBudget(id);
  if (budget.isPending) return <LoadingState />;
  if (budget.isError) return <ErrorState message={S.errorBody} onRetry={() => void budget.refetch()} illustration={<Evy pose="sorry" size={120} />} />;
  if (!budget.data) return <NotFoundState icon="wallet" title={S.budget.notFound} message={S.budget.notFoundBody} />;
  return <BudgetForm budget={budget.data} period={budget.data.period} planId={null} />;
}

function NewBudget({ period, planId }: { period: BudgetPeriod; planId: string | null }) {
  const money = useMoney();
  const gate = useRequirePlus();
  if (money.isPending) return <LoadingState />;
  if (money.isError) return <ErrorState message={S.errorBody} onRetry={() => void money.refetch()} illustration={<Evy pose="sorry" size={120} />} />;
  // Free keeps one budget: a link that got here after the room was used says so (what exists is untouched).
  if (!gate.hasRoom('budgets', money.data.budgets.length)) return <LimitReached title={S.limit.budgetsTitle} message={S.limit.budgetsBody} />;
  return <BudgetForm budget={null} period={period} planId={planId} />;
}

type BudgetFormProps = { budget: BudgetRow | null; period: BudgetPeriod; planId: string | null };

function BudgetForm({ budget, period, planId }: BudgetFormProps) {
  const router = useRouter();
  const couple = useCouple();
  const me = useMyMemberId();
  const plans = usePlans();
  const linked = couple.status === 'linked';
  // One id per form, made when it opens: a double tap or a retry saves the same budget.
  const [id] = useState(() => budget?.id ?? newId());
  const [initial] = useState<BudgetDraft>(() => ({ ...draftFromBudget(budget, phoneCurrency(), { period, today: localDay(new Date()) }), ...(budget ? {} : { planId }) }));
  const [draft, setDraft] = useState<BudgetDraft>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const exit = useFormExit(budgetDraftsDiffer(draft, initial));
  const save = useDbMutation(async (row: Record<string, unknown>) => {
    await saveBudget(row);
  });

  const errors = validateBudget(draft);
  const visible = showErrors ? errors : {};
  const set = (changes: Partial<BudgetDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const trip = draft.period === 'trip';
  const symbol = currencySymbol(draft.currency);
  const tripPlans = (plans.data ?? []).filter((plan) => plan.kind === 'travel' || plan.kind === 'date_idea').slice(0, 8);

  const onSave = () => {
    if (hasErrors(errors)) {
      setShowErrors(true);
      return;
    }
    save.mutate(budgetRowFromDraft(draft, id), {
      onSuccess: () => {
        // A new shared budget is news for the partner (a short push, never waited on); an "Only me" one says nothing.
        if (draft.shared && (!budget || !initial.shared)) void notifyPartner('money', { url: moneyRoutes.budget(id) as string });
        exit.finish(() => (budget ? router.back() : router.replace(moneyRoutes.budget(id))));
      },
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: budget ? F.editTitle : F.newTitle }} />
      <Screen keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" footer={<Button title={F.save} icon="check" onPress={onSave} loading={save.isPending} />}>
        {save.isError && <Notice tone="danger" message={F.saveFailed} />}

        <FormSection title={F.details}>
          <TextField
            label={`${F.name} ${S.expense.required}`}
            value={draft.name}
            onChangeText={(name) => set({ name })}
            placeholder={F.namePlaceholder}
            error={visible.name ? F.nameRequired : null}
            autoFocus={!budget}
            returnKeyType="next"
            maxLength={80}
          />
          <SegmentedControl<BudgetPeriod>
            accessibilityLabel={F.period}
            value={draft.period}
            options={[
              { value: 'monthly', label: S.periods.monthly, icon: 'calendar-days' },
              { value: 'trip', label: S.periods.trip, icon: 'plane' },
            ]}
            onChange={(next) => set({ period: next, startDate: next === 'trip' ? (draft.startDate ?? localDay(new Date())) : draft.startDate })}
          />
          <TextField
            label={`${F.amount} ${S.expense.required}`}
            value={draft.amount}
            onChangeText={(amount) => set({ amount })}
            numeric="decimal"
            placeholder="0"
            suffix={symbol}
            hint={trip ? F.amountSuffixTrip : F.amountSuffixMonthly}
            error={visible.amount ? F.amountInvalid : null}
          />
          <CurrencyPicker label={F.currency} value={draft.currency} onChange={(currency) => set({ currency })} phoneCurrency={phoneCurrency()} error={visible.currency ? F.currencyInvalid : null} />
        </FormSection>

        {trip && (
          <FormSection title={S.periods.trip}>
            <View style={styles.dates}>
              <DateField compact label={F.start} placeholder={F.start} value={draft.startDate} onChange={(startDate) => set({ startDate })} style={styles.date} />
              <DateField compact label={F.end} placeholder={F.end} value={draft.endDate} minimumDate={draft.startDate ?? undefined} onChange={(endDate) => set({ endDate })} style={styles.date} />
            </View>
            {visible.dates && (
              <ThemedText type="caption" themeColor="danger">
                {F.datesInvalid}
              </ThemedText>
            )}
            {tripPlans.length > 0 && (
              <ChipSelect<string>
                label={F.plan}
                value={draft.planId ?? ''}
                onChange={(value) => set({ planId: value === '' ? null : value })}
                options={[{ value: '', label: F.noPlan }, ...tripPlans.map((plan) => ({ value: plan.id, label: plan.title }))]}
                wrap
              />
            )}
          </FormSection>
        )}

        <FormSection title={F.category}>
          <ChipSelect<string>
            label={F.category}
            value={draft.category ?? ''}
            onChange={(value) => set({ category: value === '' ? null : (value as BudgetCategory) })}
            options={[{ value: '', label: F.noCategory }, ...BUDGET_CATEGORIES.map((value) => ({ value, label: S.categories[value], icon: CATEGORY_ICONS[value] }))]}
            wrap
          />
        </FormSection>

        <FormSection title={F.sharing}>
          <SharingChoice shared={draft.shared} onChange={(shared) => set({ shared })} partnerName={linked ? (couple.partner?.name ?? null) : null} locked={!canChooseSharing(budget, me)} />
        </FormSection>

        <FormSection title={F.note}>
          <TextField label={F.note} labelHidden value={draft.note} onChangeText={(note) => set({ note })} placeholder={F.notePlaceholder} multiline maxLength={500} />
        </FormSection>
      </Screen>

      <DiscardDialog visible={exit.asking} title={S.expense.discardTitle} message={S.expense.discardBody} discardLabel={S.expense.discard} keepLabel={S.expense.keepEditing} onKeep={exit.keepEditing} onDiscard={exit.discard} />
    </>
  );
}

const styles = StyleSheet.create({
  dates: { flexDirection: 'row', gap: Spacing.two },
  date: { flex: 1 },
});
