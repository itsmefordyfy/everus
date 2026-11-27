import { QuizListScreen } from '@/features/connect';
import { PlusGate } from '@/features/subscription';

/** Couple quizzes: EverUs Plus. */
export default function QuizListRoute() {
  return (
    <PlusGate feature="quizzes">
      <QuizListScreen />
    </PlusGate>
  );
}
