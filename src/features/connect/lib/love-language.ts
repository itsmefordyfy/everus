import { LOVE_LANGUAGE_KEYS, LOVE_LANGUAGE_QUIZ, type LoveLanguage, type LoveLanguageQuestion } from '../content/love-languages';

export type LoveLanguagePick = 'a' | 'b';

export type LoveLanguageResult = {
  scores: Record<LoveLanguage, number>;
  /** Highest first; a tie keeps the languages' usual order (words, time, gifts, service, touch). */
  ranked: LoveLanguage[];
  /** The language picked most, or null before any pick. */
  top: LoveLanguage | null;
};

/** Tallies the quiz: each pick is one point for the language of the option chosen; unanswered questions count nothing. */
export function scoreLoveLanguages(picks: readonly (LoveLanguagePick | null | undefined)[], questions: readonly LoveLanguageQuestion[] = LOVE_LANGUAGE_QUIZ): LoveLanguageResult {
  const scores = Object.fromEntries(LOVE_LANGUAGE_KEYS.map((key) => [key, 0])) as Record<LoveLanguage, number>;
  questions.forEach((question, index) => {
    const pick = picks[index];
    if (pick) scores[question[pick].language] += 1;
  });
  const ranked = [...LOVE_LANGUAGE_KEYS].sort((a, b) => scores[b] - scores[a] || LOVE_LANGUAGE_KEYS.indexOf(a) - LOVE_LANGUAGE_KEYS.indexOf(b));
  return { scores, ranked, top: scores[ranked[0]] > 0 ? ranked[0] : null };
}
