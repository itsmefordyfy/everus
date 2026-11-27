import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';

import { CurrencyPicker } from '@/components/currency-picker';
import { Evy } from '@/components/evy';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { FormSection } from '@/components/ui/form-section';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { SharingChoice } from '@/components/ui/sharing-choice';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import type { SavingsAccountRow } from '@/db/schema';
import { useDbMutation } from '@/db/use-db-mutation';
import { useCouple, useMyMemberId } from '@/features/couple';
import { notifyPartner } from '@/features/notify';
import { currencySymbol } from '@/features/plans/lib/money';
import { phoneCurrency } from '@/features/plans/lib/phone-currency';
import { useRequirePlus } from '@/features/subscription';
import { newId } from '@/lib/id';
import { canChooseSharing } from '@/lib/sharing';

import { saveSavings } from '../api/money';
import { useMoney, useSavingsAccount } from '../hooks/use-money';
import { useFormExit } from '../hooks/use-form-exit';
import { draftFromSavings, hasErrors, savingsDraftsDiffer, savingsRowFromDraft, validateSavings, type SavingsDraft } from '../lib/forms';
import { moneyRoutes } from '../routes';
import { MONEY_STRINGS } from '../strings';
import { DiscardDialog } from './discard-dialog';
import { LimitReached } from './limit-reached';

const S = MONEY_STRINGS;
const F = S.savingsForm;

export type SavingsFormScreenProps = { editId?: string | null };

/** New savings account (`money/savings-form`) or, with `?edit=<id>`, edit one: loads the account first. */
export function SavingsFormScreen({ editId }: SavingsFormScreenProps) {
  if (editId) return <EditSavings id={editId} />;
  return <NewSavings />;
}

function EditSavings({ id }: { id: string }) {
  const account = useSavingsAccount(id);
  if (account.isPending) return <LoadingState />;
  if (account.isError) return <ErrorState message={S.errorBody} onRetry={() => void account.refetch()} illustration={<Evy pose="sorry" size={120} />} />;
  if (!account.data) return <NotFoundState icon="piggy-bank" title={S.savings.notFound} message={S.savings.notFoundBody} />;
  return <SavingsForm account={account.data} />;
}

function NewSavings() {
  const money = useMoney();
  const gate = useRequirePlus();
  if (money.isPending) return <LoadingState />;
  if (money.isError) return <ErrorState message={S.errorBody} onRetry={() => void money.refetch()} illustration={<Evy pose="sorry" size={120} />} />;
  // Free keeps one savings account: a link that got here after the room was used says so (what exists is untouched).
  if (!gate.hasRoom('savingsAccounts', money.data.accounts.length)) return <LimitReached title={S.limit.savingsTitle} message={S.limit.savingsBody} />;
  return <SavingsForm account={null} />;
}

function SavingsForm({ account }: { account: SavingsAccountRow | null }) {
  const router = useRouter();
  const couple = useCouple();
  const me = useMyMemberId();
  const linked = couple.status === 'linked';
  // One id per form, made when it opens: a double tap or a retry saves the same account.
  const [id] = useState(() => account?.id ?? newId());
  const [initial] = useState<SavingsDraft>(() => draftFromSavings(account, phoneCurrency()));
  const [draft, setDraft] = useState<SavingsDraft>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const exit = useFormExit(savingsDraftsDiffer(draft, initial));
  const save = useDbMutation(async (row: Record<string, unknown>) => {
    await saveSavings(row);
  });

  const errors = validateSavings(draft);
  const visible = showErrors ? errors : {};
  const set = (changes: Partial<SavingsDraft>) => setDraft((current) => ({ ...current, ...changes }));

  const onSave = () => {
    if (hasErrors(errors)) {
      setShowErrors(true);
      return;
    }
    save.mutate(savingsRowFromDraft(draft, id), {
      onSuccess: () => {
        if (draft.shared && (!account || !initial.shared)) void notifyPartner('money', { url: moneyRoutes.savings(id) as string });
        exit.finish(() => (account ? router.back() : router.replace(moneyRoutes.savings(id))));
      },
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: account ? F.editTitle : F.newTitle }} />
      <Screen keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" footer={<Button title={F.save} icon="check" onPress={onSave} loading={save.isPending} />}>
        {save.isError && <Notice tone="danger" message={F.saveFailed} />}

        <FormSection title={F.details}>
          <TextField label={`${F.name} ${S.expense.required}`} value={draft.name} onChangeText={(name) => set({ name })} placeholder={F.namePlaceholder} error={visible.name ? F.nameRequired : null} autoFocus={!account} returnKeyType="next" maxLength={80} />
          <TextField label={F.target} value={draft.target} onChangeText={(target) => set({ target })} numeric="decimal" placeholder="0" suffix={currencySymbol(draft.currency)} error={visible.target ? F.targetInvalid : null} />
          <CurrencyPicker label={F.currency} value={draft.currency} onChange={(currency) => set({ currency })} phoneCurrency={phoneCurrency()} error={visible.currency ? F.currencyInvalid : null} />
          <DateField label={F.targetDate} placeholder={F.noDate} clearLabel={F.clearDate} value={draft.targetDate} onChange={(targetDate) => set({ targetDate })} />
        </FormSection>

        <FormSection title={F.sharing}>
          <SharingChoice shared={draft.shared} onChange={(shared) => set({ shared })} partnerName={linked ? (couple.partner?.name ?? null) : null} locked={!canChooseSharing(account, me)} />
        </FormSection>

        <FormSection title={F.note}>
          <TextField label={F.note} labelHidden value={draft.note} onChangeText={(note) => set({ note })} placeholder={F.notePlaceholder} multiline maxLength={500} />
        </FormSection>
      </Screen>

      <DiscardDialog visible={exit.asking} title={S.expense.discardTitle} message={S.expense.discardBody} discardLabel={S.expense.discard} keepLabel={S.expense.keepEditing} onKeep={exit.keepEditing} onDiscard={exit.discard} />
    </>
  );
}
