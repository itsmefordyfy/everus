import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { queryKeys } from '@/db/query-keys';
import type { AnswerKind } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { useCouple, useMyMemberId } from '@/features/couple';
import { localDay } from '@/lib/dates';

import { answersOfKind, challengeDays, challengeRuns, gateAnswers, gateReactions, gatesAnswers, people } from '../api/connect-api';
import { revealView } from '../lib/reveal';
import { CONNECT_STRINGS } from '../strings';

/** Today's local day; moves on when the app comes back after midnight. */
export function useToday(): string {
  const [today, setToday] = useState(() => localDay(new Date()));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(localDay(new Date()));
    });
    return () => subscription.remove();
  }, []);
  return today;
}

export type CoupleNames = {
  me: string;
  /** The partner's name, or "your partner" (lowercase, for sentences). */
  partner: string;
  /** The partner's name, or "Your partner" (for a heading). */
  partnerTitle: string;
  linked: boolean;
};

/** Display names from the local `people` rows (they exist before and after linking), the couple's state as a fallback. */
export function useNames(): CoupleNames {
  const couple = useCouple();
  const myId = useMyMemberId();
  const rows = useDbQuery(queryKeys.people, (db) => people(db));
  const mine = rows.data?.find((row) => row.id === myId);
  const theirs = rows.data?.find((row) => row.id === couple.partner?.memberId) ?? rows.data?.find((row) => row.id !== myId);
  const name = theirs?.nickname || theirs?.display_name || couple.partner?.name || '';
  return {
    me: mine?.nickname || mine?.display_name || CONNECT_STRINGS.you,
    partner: name || CONNECT_STRINGS.partnerFallback,
    partnerTitle: name || CONNECT_STRINGS.partnerFallbackTitle,
    linked: couple.status === 'linked',
  };
}

/** One gate's answers and its reveal state for this phone. */
export function useGate(gate: string) {
  const me = useMyMemberId();
  const query = useDbQuery(queryKeys.answers(gate), (db) => gateAnswers(gate, db));
  return { ...query, me, view: revealView(query.data ?? [], me, gate) };
}

export function useGates(gates: readonly string[]) {
  return useDbQuery(queryKeys.table('answers', 'gates', gates), (db) => gatesAnswers(gates, db));
}

export function useAnswersOfKind(kind: AnswerKind) {
  return useDbQuery(queryKeys.answersOfKind(kind), (db) => answersOfKind(kind, db));
}

export function useReactions(gate: string) {
  return useDbQuery(queryKeys.answerReactions(gate), (db) => gateReactions(gate, db));
}

/** Every challenge run and all their days. */
export function useChallengeData() {
  const runs = useDbQuery(queryKeys.challengeRuns, (db) => challengeRuns(db));
  const ids = (runs.data ?? []).map((run) => run.id);
  const days = useDbQuery(queryKeys.table('challenge_days', ids), (db) => challengeDays(ids, db), { enabled: !!runs.data, keepPreviousData: true });
  return {
    runs: runs.data ?? [],
    days: days.data ?? [],
    isPending: runs.isPending || (!!runs.data && ids.length > 0 && days.isPending),
    error: runs.error ?? days.error,
    refetch: () => {
      void runs.refetch();
      void days.refetch();
    },
  };
}

/** People rows (love-language results live on them). */
export function usePeople() {
  return useDbQuery(queryKeys.people, (db) => people(db));
}
