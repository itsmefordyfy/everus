import { dailyQuestionById, type DailyQuestion } from '../content/daily-questions';
import { dailyGate } from '../lib/gates';
import type { RevealState } from '../lib/reveal';
import { promptForGate } from '../lib/reveal';
import { questionFor } from '../lib/rotation';
import { useGate, useToday } from './use-connect';

export type DailyQuestionState = { day: string; gate: string; question: DailyQuestion; state: RevealState; loading: boolean };

/**
 * A day's question and where this phone is with it, for Home's nudges ("Leo's answer is here" once revealed). Before I
 * answer it says nothing about the partner: the server doesn't send their answer, or whether there is one, until then.
 */
export function useDailyQuestion(day?: string): DailyQuestionState {
  const today = useToday();
  const shown = day ?? today;
  const gate = dailyGate(shown);
  const { view, isPending } = useGate(gate);
  const question = dailyQuestionById(promptForGate(view, questionFor(shown).id)) ?? questionFor(shown);
  return { day: shown, gate, question, state: view.state, loading: isPending };
}
