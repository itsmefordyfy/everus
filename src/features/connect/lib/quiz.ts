/**
 * Quiz answers. One row per person per quiz (gate `quiz:<quizId>`): `me` are my own answers, `guess` my guesses of my
 * partner's, both as option indexes. Everything goes in at once, so the partner's row (their answers) reaches this
 * phone only after my guesses are saved and can't be peeked at mid-quiz.
 */

export type QuizValue = { me: number[]; guess: number[] };

const isIndexList = (value: unknown, length: number, options: number): value is number[] =>
  Array.isArray(value) && value.length === length && value.every((item) => Number.isInteger(item) && item >= 0 && item < options);

export function encodeQuiz(value: QuizValue): string {
  return JSON.stringify({ me: value.me, guess: value.guess });
}

/** A saved quiz answer, or null when it isn't one for a quiz of `length` questions. */
export function parseQuiz(raw: string | null | undefined, length: number, options = 4): QuizValue | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { me, guess } = value as Record<string, unknown>;
    return isIndexList(me, length, options) && isIndexList(guess, length, options) ? { me, guess } : null;
  } catch {
    return null;
  }
}

export type QuizItemResult = { index: number; myAnswer: number; partnerAnswer: number; myGuess: number; partnerGuess: number; iWasRight: boolean; partnerWasRight: boolean };

export type QuizScore = { total: number; /** My guesses that matched my partner's answers. */ iKnow: number; /** Their guesses that matched mine. */ partnerKnows: number; items: QuizItemResult[] };

export function quizScore(mine: QuizValue, partner: QuizValue): QuizScore {
  const total = Math.min(mine.me.length, partner.me.length);
  const items: QuizItemResult[] = Array.from({ length: total }, (_, index) => ({
    index,
    myAnswer: mine.me[index],
    partnerAnswer: partner.me[index],
    myGuess: mine.guess[index],
    partnerGuess: partner.guess[index],
    iWasRight: mine.guess[index] === partner.me[index],
    partnerWasRight: partner.guess[index] === mine.me[index],
  }));
  return { total, iKnow: items.filter((item) => item.iWasRight).length, partnerKnows: items.filter((item) => item.partnerWasRight).length, items };
}
