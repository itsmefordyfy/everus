import type { Href } from 'expo-router';

/**
 * Every route the Connect screens open, in one place. Typed as `Href` by hand because several targets belong to modules
 * built alongside this one (notes, Open When, capsules, the companion), and the generated route types only catch up
 * once the dev server regenerates them.
 */
const href = (path: string) => path as Href;

export const CONNECT_ROUTES = {
  question: (day?: string) => href(day ? `/connect/question?day=${day}` : '/connect/question'),
  thisOrThat: href('/connect/this-or-that'),
  quizzes: href('/connect/quiz'),
  quiz: (id: string) => href(`/connect/quiz/${encodeURIComponent(id)}`),
  starters: href('/connect/starters'),
  checkin: href('/connect/checkin'),
  challenges: href('/connect/challenges'),
  challenge: (id: string) => href(`/connect/challenges/${encodeURIComponent(id)}`),
  loveLanguages: href('/connect/love-languages'),
  loveLanguageQuiz: href('/connect/love-languages/quiz'),
  appreciation: href('/connect/appreciation'),
  /** Task 8 reads `kind` and `prompt` (the prompt starts the note). */
  writeNote: (prompt: string) => href(`/notes/new?kind=note&prompt=${encodeURIComponent(prompt)}`),
  notes: href('/notes'),
  openWhen: href('/open-when'),
  capsules: href('/capsules'),
  companion: href('/companion'),
  /** Task 4's connect screen (My code and Scan). */
  link: href('/link'),
};
