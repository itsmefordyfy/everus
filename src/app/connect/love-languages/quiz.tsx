import { LoveLanguageQuizScreen } from '@/features/connect';
import { PlusGate } from '@/features/subscription';

/** The love-language quiz and the side-by-side results: EverUs Plus (the five lessons stay Free). */
export default function LoveLanguageQuizRoute() {
  return (
    <PlusGate feature="love_languages">
      <LoveLanguageQuizScreen />
    </PlusGate>
  );
}
