import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Evy } from '@/components/evy';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { DateField } from '@/components/ui/date-field';
import { FormSection } from '@/components/ui/form-section';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { SavingsAccountRow, SavingsEntryKind, SavingsEntryRow } from '@/db/schema';
import { useDbMutation } from '@/db/use-db-mutation';
import { useCouple } from '@/features/couple';
import { notifyPartner } from '@/features/notify';
import { currencySymbol, formatMoney } from '@/features/plans/lib/money';
import { localDay } from '@/lib/dates';
import { newId } from '@/lib/id';
import { isShared } from '@/lib/sharing';

import { deleteSavingsEntry, saveSavingsEntry } from '../api/money';
import { useMoneyPeople, useSavingsAccount, useSavingsEntries } from '../hooks/use-money';
import { useFormExit } from '../hooks/use-form-exit';
import { draftFromSavingsEntry, hasErrors, savingsEntryDraftsDiffer, savingsEntryRowFromDraft, validateSavingsEntry, type SavingsEntryDraft } from '../lib/forms';
import { savingsStatus } from '../lib/money-math';
import { moneyRoutes } from '../routes';
import { MONEY_STRINGS } from '../strings';
import { DiscardDialog } from './discard-dialog';

const S = MONEY_STRINGS;
const F = S.savingsEntryForm;

export type SavingsEntryFormScreenProps = { accountId: string; kind?: SavingsEntryKind; editId?: string | null };

/** Put money in or take some out (`money/savings-entry-form?account=`), or change or remove one entry (`&edit=`). */
export function SavingsEntryFormScreen({ accountId, kind = 'deposit', editId = null }: SavingsEntryFormScreenProps) {
  const account = useSavingsAccount(accountId);
  const entries = useSavingsEntries(accountId);
  if (account.isPending || entries.isPending) return <LoadingState />;
  if (account.isError || entries.isError) return <ErrorState message={S.errorBody} onRetry={() => void (account.isError ? account.refetch() : entries.refetch())} illustration={<Evy pose="sorry" size={120} />} />;
  if (!account.data) return <NotFoundState icon="piggy-bank" title={S.savings.notFound} message={S.savings.notFoundBody} />;
  const entry = editId ? (entries.data.find((row) => row.id === editId) ?? null) : null;
  if (editId && !entry) return <NotFoundState icon="piggy-bank" title={S.savings.notFound} message={S.savings.notFoundBody} />;
  return <SavingsEntryForm account={account.data} entries={entries.data} entry={entry} kind={kind} />;
}

type FormProps = { account: SavingsAccountRow; entries: SavingsEntryRow[]; entry: SavingsEntryRow | null; kind: SavingsEntryKind };

function SavingsEntryForm({ account, entries, entry, kind }: FormProps) {
  const router = useRouter();
  const couple = useCouple();
  const people = useMoneyPeople();
  // One id per form, made when it opens: a double tap or a retry saves the same entry.
  const [id] = useState(() => entry?.id ?? newId());
  const [initial] = useState<SavingsEntryDraft>(() => draftFromSavingsEntry(entry, kind, localDay(new Date()), people.myId));
  const [draft, setDraft] = useState<SavingsEntryDraft>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [removing, setRemoving] = useState(false);
  const exit = useFormExit(savingsEntryDraftsDiffer(draft, initial));
  const save = useDbMutation(async (row: Record<string, unknown>) => {
    await saveSavingsEntry(row);
  });
  const remove = useDbMutation(async () => deleteSavingsEntry(id));

  // What was saved without this entry: a withdrawal may not take more than that.
  const balanceBefore = savingsStatus(account, entries.filter((row) => row.id !== id)).balanceCents;
  const errors = validateSavingsEntry(draft, balanceBefore);
  const visible = showErrors ? errors : {};
  const set = (changes: Partial<SavingsEntryDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const shared = isShared(account);
  const title = entry ? F.editTitle : draft.kind === 'deposit' ? F.depositTitle : F.withdrawalTitle;

  const who = [
    { value: people.myId, label: people.myName ?? F.me },
    ...(people.partnerId && people.linked ? [{ value: people.partnerId, label: people.partnerName ?? couple.partner?.name ?? S.partnerFallback }] : []),
  ];

  const onSave = () => {
    if (hasErrors(errors)) {
      setShowErrors(true);
      return;
    }
    save.mutate(savingsEntryRowFromDraft(draft, id, account.id), {
      onSuccess: () => {
        // New savings in a shared account are news for the partner; an "Only me" account says nothing.
        if (shared && !entry) void notifyPartner('money', { url: moneyRoutes.savings(account.id) as string });
        exit.finish(() => router.back());
      },
    });
  };

  return (
    <>
      <Stack.Screen options={{ title }} />
      <Screen keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" footer={<Button title={F.save} icon="check" onPress={onSave} loading={save.isPending} />}>
        {(save.isError || remove.isError) && <Notice tone="danger" message={F.saveFailed} />}

        <FormSection title={account.name}>
          <SegmentedControl<SavingsEntryKind>
            accessibilityLabel={F.kind}
            value={draft.kind}
            options={[
              { value: 'deposit', label: S.savings.deposit, icon: 'plus' },
              { value: 'withdrawal', label: S.savings.withdrawal, icon: 'rotate-ccw' },
            ]}
            onChange={(next) => set({ kind: next })}
          />
          <TextField
            label={F.amount}
            value={draft.amount}
            onChangeText={(amount) => set({ amount })}
            numeric="decimal"
            placeholder="0"
            suffix={currencySymbol(account.currency)}
            autoFocus={!entry}
            error={visible.amount ? F.amountInvalid : visible.balance ? F.tooMuch(formatMoney(balanceBefore, account.currency)) : null}
          />
          <DateField label={F.date} placeholder={F.date} value={draft.madeOn} onChange={(madeOn) => set({ madeOn: madeOn ?? draft.madeOn })} error={visible.date ? F.dateInvalid : null} />
          <TextField label={F.note} value={draft.note} onChangeText={(note) => set({ note })} placeholder={F.notePlaceholder} maxLength={140} returnKeyType="done" />
        </FormSection>

        {who.length > 1 && (
          <FormSection title={F.by}>
            <ChipSelect<string> label={F.by} value={draft.madeBy ?? ''} onChange={(madeBy) => set({ madeBy })} options={who} wrap />
          </FormSection>
        )}

        {entry && <Button title={F.delete} variant="outline" icon="trash-2" onPress={() => setRemoving(true)} style={styles.delete} />}
      </Screen>

      <DiscardDialog visible={exit.asking} title={F.discardTitle} message={F.discardBody} discardLabel={F.discard} keepLabel={F.keepEditing} onKeep={exit.keepEditing} onDiscard={exit.discard} />
      <ConfirmationDialog
        visible={removing}
        title={F.deleteTitle}
        message={shared && people.linked ? F.deleteBody : F.deleteBodyPrivate}
        confirmLabel={S.savings.deleteConfirm}
        cancelLabel={S.savings.keep}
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
});
