/**
 * Love languages, written for EverUs: five short lessons with two ideas each, and a 15-question quiz. Each question
 * offers two ways of feeling loved, one per language; every language appears six times, so no language is favoured by
 * the quiz itself. The result is the language picked most (`lib/love-language.ts`) and is saved to the person's own
 * `people.love_language` as its key.
 */

export type LoveLanguage = 'words' | 'time' | 'gifts' | 'service' | 'touch';

export const LOVE_LANGUAGE_KEYS: readonly LoveLanguage[] = ['words', 'time', 'gifts', 'service', 'touch'];

export type LoveLanguageLesson = { key: LoveLanguage; title: string; short: string; lesson: string; ideas: readonly [string, string] };

export const LOVE_LANGUAGES: Record<LoveLanguage, LoveLanguageLesson> = {
  words: {
    key: 'words',
    title: 'Words of affirmation',
    short: 'Words',
    lesson: 'Some people feel most loved when it is said out loud: a sincere compliment, a thank-you that names the thing, a note that says “I see you”. Specific words land better than big ones, and kind words in front of others count double.',
    ideas: ['Leave a note somewhere they will find it tomorrow morning.', 'Tell them one thing you admired about how they handled today.'],
  },
  time: {
    key: 'time',
    title: 'Quality time',
    short: 'Time',
    lesson: 'For some, love is undivided attention: phones down, eyes up, time that is clearly chosen. It is less about doing something special and more about being fully there, even for twenty minutes.',
    ideas: ['Take a phone-free walk and ask about their week.', 'Put a weekly “just us” evening in the calendar and protect it.'],
  },
  gifts: {
    key: 'gifts',
    title: 'Thoughtful gifts',
    short: 'Gifts',
    lesson: 'Gifts are about the thought, not the price. A small thing that says “I was thinking of you” (a favourite snack, a flower, a book they mentioned) shows they are remembered when apart.',
    ideas: ['Bring home their favourite treat on an ordinary day.', 'Keep a list of things they mention wanting, and surprise them with one.'],
  },
  service: {
    key: 'service',
    title: 'Acts of service',
    short: 'Service',
    lesson: 'Some people hear love in what you do: taking a chore off their plate, fixing the thing that bothers them, handling a task before they ask. It says “I want your life to be lighter”.',
    ideas: ['Do one chore they usually do, without mentioning it.', 'Ask “What is one thing I could take off your list this week?”'],
  },
  touch: {
    key: 'touch',
    title: 'Physical touch',
    short: 'Touch',
    lesson: 'For some, closeness is felt: a hand held on a walk, a hug at the door, sitting close on the sofa. Small, everyday touch often matters more than grand gestures, always within what both are comfortable with.',
    ideas: ['Greet them with a proper hug when either of you comes home.', 'Hold hands on your next walk or drive.'],
  },
};

export type LoveLanguageQuestion = { a: { text: string; language: LoveLanguage }; b: { text: string; language: LoveLanguage } };

const q = (aText: string, aLanguage: LoveLanguage, bText: string, bLanguage: LoveLanguage): LoveLanguageQuestion => ({ a: { text: aText, language: aLanguage }, b: { text: bText, language: bLanguage } });

/** I feel most loved when… */
export const LOVE_LANGUAGE_QUIZ: readonly LoveLanguageQuestion[] = [
  q('My partner tells me they are proud of me', 'words', 'We spend an evening together with no distractions', 'time'),
  q('I get a small surprise that shows they were thinking of me', 'gifts', 'They handle a task I was dreading', 'service'),
  q('They hold my hand while we walk', 'touch', 'They send a message saying what they love about me', 'words'),
  q('We go somewhere together, just the two of us', 'time', 'They bring me something small from their day', 'gifts'),
  q('They make me a cup of tea or coffee without asking', 'service', 'We sit close on the sofa', 'touch'),
  q('They thank me for something specific I did', 'words', 'They give me a thoughtful present for no reason', 'gifts'),
  q('They put their phone away to really listen', 'time', 'They help with something on my to-do list', 'service'),
  q('I get a long hug after a hard day', 'touch', 'We plan a day out together', 'time'),
  q('They compliment me in front of others', 'words', 'They take care of a chore so I can rest', 'service'),
  q('They remember something I wanted and get it for me', 'gifts', 'They give me a back or shoulder rub', 'touch'),
  q('They write me a note I can keep', 'words', 'They reach for my hand without thinking', 'touch'),
  q('We have a long, unhurried conversation', 'time', 'They surprise me with a favourite treat', 'gifts'),
  q('They fix something that has been bothering me', 'service', 'They tell me what I mean to them', 'words'),
  q('A keepsake from a special day together', 'gifts', 'A whole afternoon of shared plans', 'time'),
  q('They cook my favourite meal', 'service', 'They hug me when I walk in the door', 'touch'),
];

export function isLoveLanguage(value: unknown): value is LoveLanguage {
  return typeof value === 'string' && (LOVE_LANGUAGE_KEYS as readonly string[]).includes(value);
}

/** A saved `people.love_language` as words ("Quality time"), or null when it isn't a known key. */
export function loveLanguageLabel(value: string | null | undefined): string | null {
  return isLoveLanguage(value) ? LOVE_LANGUAGES[value].title : null;
}
