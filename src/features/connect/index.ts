/**
 * Connect: daily questions answered apart and revealed together, This or That, quizzes, conversation starters, weekly
 * check-ins, challenges, love languages and appreciation prompts. The public API other features use.
 */
export { ConnectHub } from './components/connect-hub';
export { DailyQuestionCard, type DailyQuestionCardProps } from './components/daily-question-card';
export { ChallengeCard, type ChallengeCardProps } from './components/challenge-card';
export { ConnectReminders } from './components/connect-reminders';
export { QuestionScreen, type QuestionScreenProps } from './components/question-screen';
export { ThisOrThatScreen } from './components/this-or-that-screen';
export { QuizListScreen, QuizScreen, type QuizScreenProps } from './components/quiz-screens';
export { StartersScreen } from './components/starters-screen';
export { CheckinScreen } from './components/checkin-screen';
export { ChallengesScreen, ChallengeScreen, type ChallengeScreenProps } from './components/challenge-screens';
export { LoveLanguagesScreen, LoveLanguageQuizScreen } from './components/love-language-screens';
export { AppreciationScreen } from './components/appreciation-screen';

export { questionFor, answerableDays, canAnswerDay, ROTATION_EPOCH } from './lib/rotation';
export { dailyGate, thisOrThatGate, quizGate, checkinGate } from './lib/gates';
export { revealView, type RevealState, type GateView } from './lib/reveal';
export { dailyStreak } from './lib/streak';
export { useDailyQuestion } from './hooks/use-daily-question';
export { DAILY_QUESTIONS, dailyQuestionById, type DailyQuestion, type QuestionCategory } from './content/daily-questions';
export { LOVE_LANGUAGES, LOVE_LANGUAGE_KEYS, loveLanguageLabel, isLoveLanguage, type LoveLanguage } from './content/love-languages';
export { APPRECIATION_PROMPTS } from './content/appreciation';
export { CONNECT_ROUTES } from './lib/routes';

/**
 * The Connect surfaces that belong to EverUs Plus (the design doc's Free/Plus split), for the gating task to wire.
 * Everything else here is Free: the daily question and its history, This or That, conversation starters, love-language
 * lessons, appreciation prompts, and one active challenge.
 */
export const PLUS_SURFACES = [
  /** `connect/quiz/*`: couple quizzes (the doc lists quizzes under Plus). */
  'quizzes',
  /** `connect/checkin`: the weekly check-in (Plus in the doc). */
  'checkins',
  /** Starting a second challenge while one is active (`startChallenge`; Free keeps one active, the doc's `activeChallenges: 1`). */
  'challenges.moreThanOneActive',
  /** The love-language quiz and the side-by-side results (`connect/love-languages/quiz`); the five lessons stay Free. [call] */
  'loveLanguages.quiz',
] as const;

export type ConnectPlusSurface = (typeof PLUS_SURFACES)[number];
