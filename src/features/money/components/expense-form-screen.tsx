import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CurrencyPicker } from '@/components/currency-picker';
import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { DateField } from '@/components/ui/date-field';
import { FormSection } from '@/components/ui/form-section';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { SharingChoice } from '@/components/ui/sharing-choice';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { BudgetEntryRow, BudgetRow } from '@/db/schema';
import { useDbMutation } from '@/db/use-db-mutation';
import { useCouple, useMyMemberId } from '@/features/couple';
import { notifyPartner } from '@/features/notify';
import { usePlan } from '@/features/plans/hooks/use-plans';
import { currencySymbol } from '@/features/plans/lib/money';
import { phoneCurrency } from '@/features/plans/lib/phone-currency';
import { track } from '@/lib/analytics';
import { localDay } from '@/lib/dates';
import { newId } from '@/lib/id';
import { canChooseSharing, isShared } from '@/lib/sharing';

import { deleteExpense, saveExpense } from '../api/money';
import { useBudgetEntry, useMoney, useMoneyPeople } from '../hooks/use-money';
import { useFormExit } from '../hooks/use-form-exit';
import { planBudget } from '../lib/expenses';
import { BUDGET_CATEGORIES, draftFromExpense, expenseDraftsDiffer, expenseRowFromDraft, hasErrors, validateExpense, type BudgetCategory, type ExpenseDraft } from '../lib/forms';
import { moneyRoutes } from '../routes';
import { MONEY_STRINGS } from '../strings';
import { DiscardDialog } from './discard-dialog';
import { CATEGORY_ICONS } from './money-look';

const S = MONEY_STRINGS;
const F = S.expense;

export type ExpenseFormScreenProps = {
  /** Preselects a budget (from a budget's page); none for an expense on its own. */
  budgetId?: string | null;
  /** Ties the expense to a date or trip (from a plan's page); its trip budget is preselected when there is one. */
  planId?: string | null;
  editId?: string | null;
};

/**
 * Log an expense, in a budget or on its own (owner, 2026-11-23: track expenses and date expenses, typed in by hand; no
 * Apple Pay or Google Pay import), or with `editId` change or remove one. Loads the budgets (and the entry) first.
 */
export function ExpenseFormScreen({ budgetId = null, planId = null, editId = null }: ExpenseFormScreenProps) {
  const money = useMoney();
  const entry = useBudgetEntry(editId);
  if (money.isPending || (editId && entry.isPending)) return <LoadingState />;
  if (money.isError || entry.isError) return <ErrorState message={S.errorBody} onRetry={() => void (money.isError ? money.refetch() : entry.refetch())} illustration={<Evy pose="sorry" size={120} />} />;
  if (editId && !entry.data) return <NotFoundState icon="wallet" title={F.notFound} message={S.budget.notFoundBody} />;
  return <ExpenseForm budgets={money.data.budgets} entry={editId ? (entry.data ?? null) : null} budgetId={budgetId} planId={planId} />;
}

function ExpenseForm({ budgets, entry, budgetId, planId }: { budgets: BudgetRow[]; entry: BudgetEntryRow | null; budgetId: string | null; planId: string | null }) {
  const router = useRouter();
  const couple = useCouple();
  const me = useMyMemberId();
  const people = useMoneyPeople();
  const linked = couple.status === 'linked';
  const linkedPlan = usePlan(entry?.plan_id ?? planId ?? '');
  // One id per form, made when it opens: a double tap or a retry saves the same entry.
  const [id] = useState(() => entry?.id ?? newId());
  const [initial] = useState<ExpenseDraft>(() => {
    const fromPlan = planId ? planBudget(budgets, planId) : null;
    const chosen = budgetId ?? fromPlan?.id ?? null;
    return draftFromExpense(entry, localDay(new Date()), people.myId, {
      budgetId: budgets.some((budget) => budget.id === chosen) ? chosen : null,
      planId,
      currency: phoneCurrency(),
      shared: linked,
      category: planId ? 'dates' : null,
    });
  });
  const [draft, setDraft] = useState<ExpenseDraft>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [removing, setRemoving] = useState(false);
  const exit = useFormExit(expenseDraftsDiffer(draft, initial));
  const save = useDbMutation(async (row: Record<string, unknown>) => {
    await saveExpense(row);
    // A category is one of the app's own kinds; the amount and note are never sent.
    if (!entry) track('expense_added', { category: draft.category ?? 'none' });
  });
  const remove = useDbMutation(async () => deleteExpense(id));

  const budget = draft.budgetId ? (budgets.find((candidate) => candidate.id === draft.budgetId) ?? null) : null;
  const errors = validateExpense(draft);
  const visible = showErrors ? errors : {};
  const set = (changes: Partial<ExpenseDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const currency = budget?.currency ?? draft.currency;
  const shared = budget ? isShared(budget) : draft.shared;
  const plan = linkedPlan.data && draft.planId ? linkedPlan.data : null;

  // Who can have paid: me, and the partner while connected; an entry made by someone no longer here keeps its payer.
  const payers = [
    { value: people.myId, label: people.myName ?? F.me },
    ...(people.partnerId && people.linked ? [{ value: people.partnerId, label: people.partnerName ?? couple.partner?.name ?? S.partnerFallback }] : []),
  ];

  const onSave = () => {
    if (hasErrors(errors)) {
      setShowErrors(true);
      return;
    }
    save.mutate(expenseRowFromDraft(draft, id, budget, entry), {
      onSuccess: () => {
        // New shared spending is news for the partner; "Only me" says nothing.
        if (shared && !entry) void notifyPartner('money', { url: (budget ? moneyRoutes.budget(budget.id) : moneyRoutes.home) as string });
        exit.finish(() => router.back());
      },
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: entry ? F.editTitle : F.newTitle }} />
      <Screen keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" footer={<Button title={F.save} icon="check" onPress={onSave} loading={save.isPending} />}>
        {(save.isError || remove.isError) && <Notice tone="danger" message={F.saveFailed} />}

        <FormSection title={F.details}>
          <TextField label={`${F.amount} ${F.required}`} value={draft.amount} onChangeText={(amount) => set({ amount })} numeric="decimal" placeholder="0" suffix={currencySymbol(currency)} autoFocus={!entry} error={visible.amount ? F.amountInvalid : null} />
          <TextField label={F.note} value={draft.note} onChangeText={(note) => set({ note })} placeholder={plan ? F.notePlaceholderDate : F.notePlaceholder} maxLength={140} returnKeyType="done" />
          <DateField label={F.date} placeholder={F.date} value={draft.spentOn} onChange={(spentOn) => set({ spentOn: spentOn ?? draft.spentOn })} error={visible.date ? F.dateInvalid : null} />
          {!budget && <CurrencyPicker label={F.currency} value={draft.currency} onChange={(code) => set({ currency: code })} phoneCurrency={phoneCurrency()} error={visible.currency ? F.currencyInvalid : null} />}
        </FormSection>

        {plan && (
          <FormSection title={F.forDate}>
            <ListRow icon="calendar-heart" title={plan.title} subtitle={F.forDateHint} showChevron={false} trailing={<Button title={F.unlinkDate} variant="ghost" size="small" onPress={() => set({ planId: null })} />} />
          </FormSection>
        )}

        <FormSection title={F.category}>
          <ChipSelect<string>
            label={F.category}
            value={draft.category ?? ''}
            onChange={(value) => set({ category: value === '' ? null : (value as BudgetCategory) })}
            options={[{ value: '', label: S.budgetForm.noCategory }, ...BUDGET_CATEGORIES.map((value) => ({ value, label: S.categories[value], icon: CATEGORY_ICONS[value] }))]}
            wrap
          />
        </FormSection>

        {payers.length > 1 && (
          <FormSection title={F.paidBy}>
            <ChipSelect<string> label={F.paidBy} value={draft.paidBy ?? ''} onChange={(paidBy) => set({ paidBy })} options={payers} wrap />
          </FormSection>
        )}

        {budgets.length > 0 && (
          <FormSection title={F.budget} footer={F.budgetHint}>
            <ChipSelect<string>
              label={F.budget}
              value={draft.budgetId ?? ''}
              onChange={(value) => set({ budgetId: value === '' ? null : value })}
              options={[{ value: '', label: F.noBudget }, ...budgets.map((candidate) => ({ value: candidate.id, label: candidate.name, icon: candidate.period === 'trip' ? ('plane' as const) : ('wallet' as const) }))]}
              wrap
            />
          </FormSection>
        )}

        <FormSection title={S.budgetForm.sharing}>
          {budget ? (
            <View style={styles.follows}>
              <ThemedText type="secondary">{F.followsBudget(budget.name, isShared(budget))}</ThemedText>
            </View>
          ) : (
            <SharingChoice shared={draft.shared} onChange={(value) => set({ shared: value })} partnerName={linked ? (couple.partner?.name ?? null) : null} locked={!canChooseSharing(entry, me)} />
          )}
        </FormSection>

        {entry && <Button title={F.delete} variant="outline" icon="trash-2" onPress={() => setRemoving(true)} style={styles.delete} />}
      </Screen>

      <DiscardDialog visible={exit.asking} title={F.discardTitle} message={F.discardBody} discardLabel={F.discard} keepLabel={F.keepEditing} onKeep={exit.keepEditing} onDiscard={exit.discard} />
      <ConfirmationDialog
        visible={removing}
        title={F.deleteTitle}
        message={shared && people.linked ? F.deleteBody : F.deleteBodyPrivate}
        confirmLabel={S.budget.deleteConfirm}
        cancelLabel={S.budget.keep}
        destructive
        busy={remove.isPending}
        onCancel={() => setRemoving(false)}
        onConfirm={() => remove.mutate(undefined, { onSuccess: () => exit.finish(() => router.back()), onSettled: () => setRemoving(false) })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  delete: { alignSelf: 'flex-start', marginTop: Spacing.two },
  follows: { paddingVertical: Spacing.one },
});
