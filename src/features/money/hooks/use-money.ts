import { router, type Href } from 'expo-router';

import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useCouple, useMyMemberId } from '@/features/couple';
import { useRequirePlus } from '@/features/subscription';

import { entriesOfAccount, entriesOfBudget, getBudget, getBudgetEntry, getSavingsAccount, getSavingsEntry, listPeople, readMoney } from '../api/money';
import { moneyRoutes } from '../routes';

/** Every budget, expense, savings account and deposit, read once for the screens that summarise them. */
export function useMoney() {
  return useDbQuery(queryKeys.table('money', 'all'), (db) => readMoney(db));
}

export function useBudget(id: string) {
  return useDbQuery(queryKeys.table('budgets', id), (db) => getBudget(db, id));
}

export function useBudgetEntries(budgetId: string) {
  return useDbQuery(queryKeys.table('budget_entries', 'of', budgetId), (db) => entriesOfBudget(db, budgetId));
}

export function useBudgetEntry(id: string | null) {
  return useDbQuery(queryKeys.table('budget_entries', id), (db) => (id ? getBudgetEntry(db, id) : Promise.resolve(null)), { enabled: id !== null });
}

export function useSavingsAccount(id: string) {
  return useDbQuery(queryKeys.table('savings_accounts', id), (db) => getSavingsAccount(db, id));
}

export function useSavingsEntries(accountId: string) {
  return useDbQuery(queryKeys.table('savings_entries', 'of', accountId), (db) => entriesOfAccount(db, accountId));
}

export function useSavingsEntry(id: string | null) {
  return useDbQuery(queryKeys.table('savings_entries', id), (db) => (id ? getSavingsEntry(db, id) : Promise.resolve(null)), { enabled: id !== null });
}

export type MoneyPeople = {
  myId: string;
  myName: string | null;
  partnerId: string | null;
  partnerName: string | null;
  linked: boolean;
  /** "Me" for this phone's owner, the partner's name, else null (someone no longer in the couple). */
  nameOf: (memberId: string | null, fallbacks: { me: string; partner: string }) => string | null;
};

/** Who can have paid or saved: me, and the partner (their `people` row, or the couple's record of them). */
export function useMoneyPeople(): MoneyPeople {
  const myId = useMyMemberId();
  const couple = useCouple();
  const people = useDbQuery(queryKeys.table('people', 'money'), (db) => listPeople(db));
  const mine = people.data?.find((person) => person.id === myId) ?? null;
  const partnerRow = people.data?.find((person) => person.id !== myId) ?? null;
  const partnerId = couple.partner?.memberId ?? partnerRow?.id ?? null;
  const myName = mine?.nickname || mine?.display_name || null;
  const partnerName = partnerRow?.nickname || partnerRow?.display_name || couple.partner?.name || null;
  return {
    myId,
    myName,
    partnerId,
    partnerName,
    linked: couple.status === 'linked',
    nameOf: (memberId, fallbacks) => (memberId === null || memberId === '' ? null : memberId === myId ? (myName ?? fallbacks.me) : memberId === partnerId ? (partnerName ?? fallbacks.partner) : null),
  };
}

/**
 * The ways to add a budget or a savings account, with Free's room (one of each): `addBudget` opens the form while there's
 * room and the paywall otherwise; `…Locked` says to draw the Plus pill. Ones already saved stay readable, editable and removable.
 */
export function useAddMoney(): { addBudget: (period?: 'monthly' | 'trip') => void; addSavings: () => void; budgetLocked: boolean; savingsLocked: boolean } {
  const gate = useRequirePlus();
  const { data } = useMoney();
  const budgets = data?.budgets.length ?? 0;
  const accounts = data?.accounts.length ?? 0;
  return {
    addBudget: (period) => {
      gate.requireRoom('budgets', budgets, () => router.push(moneyRoutes.newBudget(period) as Href));
    },
    addSavings: () => {
      gate.requireRoom('savingsAccounts', accounts, () => router.push(moneyRoutes.newSavings as Href));
    },
    budgetLocked: !gate.hasRoom('budgets', budgets),
    savingsLocked: !gate.hasRoom('savingsAccounts', accounts),
  };
}
