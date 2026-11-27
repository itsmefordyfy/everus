import { useLocalSearchParams } from 'expo-router';

import { QuizScreen } from '@/features/connect';
import { PlusGate } from '@/features/subscription';

/** One couple quiz: EverUs Plus. */
export default function QuizRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PlusGate feature="quizzes">
      <QuizScreen id={typeof id === 'string' ? id : ''} />
    </PlusGate>
  );
}
