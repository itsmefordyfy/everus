/**
 * Challenges, written for EverUs: one small prompt a day that both partners mark done. Ids are stable (a run stores
 * `challenge_id`, a day row its day number): never reorder the days.
 */

export type Challenge = { id: string; title: string; blurb: string; icon: 'hand-heart' | 'message-circle-heart' | 'calendar-heart'; days: readonly string[] };

const appreciation = [
  'Tell your partner one thing they did this week that made life easier.',
  'Write down three things you love about your partner’s character, and share one.',
  'Thank your partner for something they do so often it goes unnoticed.',
  'Send a message in the middle of the day about a quality you admire in them.',
  'Tell your partner about a moment you felt proud of them.',
  'Do one small thing your partner usually does, without being asked.',
  'Share a memory of the two of you that you are grateful for, and why it matters.',
];

const communication = [
  'Ask “How are you, really?” and listen without fixing anything.',
  'Share one high and one low from your day, and ask for theirs.',
  'Put phones away for twenty minutes of conversation.',
  'Tell your partner one thing you need this week, plainly and kindly.',
  'Repeat back what your partner said before you reply, once today.',
  'Ask about something they are looking forward to.',
  'Share a worry you have been carrying alone.',
  'Give one specific compliment about something they said.',
  'Ask your partner how they like to be comforted, and note it.',
  'Talk about a small irritation calmly, using “I feel” instead of “you always”.',
  'Ask an open question about their childhood.',
  'Check in about the week ahead: what is busy, what could be shared?',
  'Say sorry for something small you have let slide.',
  'Ask what made them laugh today.',
  'Talk for ten minutes about a dream for next year.',
  'Notice your tone in one conversation and soften it.',
  'Ask your partner what they wish you understood better about their work or day.',
  'Share one thing you have learned about yourself recently.',
  'Agree on a signal for “I need a pause” during a hard talk.',
  'Ask your partner what helps them feel heard.',
  'Talk about how you each like to spend a free evening.',
  'Share one thing you appreciate about how your partner communicates.',
  'Ask about a friendship that matters to them.',
  'Plan one decision together from start to finish, taking turns to speak.',
  'Send a voice message instead of a text, just to say hello.',
  'Ask your partner what a perfect weekend would look like this month.',
  'Talk about a money goal without judging each other’s habits.',
  'Share a moment this month when you felt close.',
  'Ask what you could do more of, and what you could do less of.',
  'Look back on the month together: what changed in how you talk?',
];

const dates = [
  'Plan a no-screens dinner at home, even if it is simple.',
  'Take a walk somewhere neither of you has walked before.',
  'Cook a dish from a cuisine you have never tried.',
  'Have a picnic, indoors or out.',
  'Visit a bookshop and pick a book for each other.',
  'Watch the sunrise or the sunset together.',
  'Recreate your first date, or the closest version of it.',
  'Try a free local event or a museum.',
  'Have a games night for two.',
  'Make a playlist together and listen to it start to finish.',
  'Go for dessert somewhere new.',
  'Plan a day trip on a small budget.',
  'Take photos of each other around your neighbourhood.',
  'Write down your next three dates together.',
];

export const CHALLENGES: readonly Challenge[] = [
  { id: 'appreciation-7', title: '7 Days of Appreciation', blurb: 'A week of noticing, thanking and saying it out loud.', icon: 'hand-heart', days: appreciation },
  { id: 'communication-30', title: '30 Days of Better Communication', blurb: 'One small habit a day for talking, listening and being heard.', icon: 'message-circle-heart', days: communication },
  { id: 'dates-14', title: '14 Days of Dates', blurb: 'Two weeks of simple dates, most of them free.', icon: 'calendar-heart', days: dates },
];

const BY_ID = new Map(CHALLENGES.map((challenge) => [challenge.id, challenge]));

export function challengeById(id: string): Challenge | null {
  return BY_ID.get(id) ?? null;
}
