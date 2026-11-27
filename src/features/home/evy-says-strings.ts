/**
 * What Evy says on Home (owner, 2026-11-23). Plain data with no imports, so the rules that choose among them stay pure. A
 * few variants each, so the same line isn't there every day; `{name}`, `{partner}`, `{n}`, `{years}` and `{title}` are filled in.
 */
export const EVY_SAYS = {
  anniversaryToday: [
    'Happy anniversary, {name}! {years} together today. Tell {partner} what this year meant to you.',
    'It’s your day. {years} together, and every one of them is part of your story.',
  ],
  anniversarySoon: [
    'Your anniversary is {n} away. Let’s prepare something special.',
    '{n} until your anniversary. Want a few ideas to make it memorable?',
  ],
  visitSoon: [
    'Only {n} until you’re together. Want ideas for your first day?',
    '{n} to go. A small welcome plan could make the reunion even sweeter.',
  ],
  eventSoon: [
    '{title} is {n} away. Want help finding the right words?',
    '{title} is coming up in {n}. A little note ahead of time would mean a lot.',
  ],
  question: [
    'Have you answered today’s question yet? It only takes a minute.',
    'Today’s question is waiting. Your answer stays hidden until you both have answered.',
    'A small question for the two of you today. Want to answer it?',
  ],
  plan: [
    'Why not plan a little date this weekend?',
    'Nothing planned yet. Tell me your budget and I’ll suggest something memorable.',
    'Even a simple night at home can become a favourite memory. Want ideas?',
  ],
  memory: [
    'Ready to make another beautiful memory together?',
    'It’s been a little while since your last memory. What’s one moment worth keeping?',
    'A photo and a few words is all a memory needs. Want to add one?',
  ],
  hello: {
    morning: ['Good morning, {name}! Ready for a lovely day?', 'Good morning, {name}. Anything you want to do with {partner} today?'],
    afternoon: ['Good afternoon, {name}! A small gesture for {partner} goes a long way.', 'Hello, {name}. How is your day going?'],
    evening: ['Good evening, {name}. How about a few kind words for {partner} tonight?', 'Hi {name}. A quiet evening is a good time to say something sweet.'],
  },
  action: {
    anniversaryNote: 'Write a note',
    ideas: 'Get ideas',
    note: 'Write a note',
    question: 'Answer it',
    plan: 'Plan a date',
    memory: 'Add a memory',
    evy: 'Ask Evy',
    dismiss: 'Not now',
  },
  /** Spoken for "in 1 day", "in 5 days", "today". */
  days: (n: number) => (n === 1 ? '1 day' : `${n} days`),
  partnerFallback: 'your partner',
} as const;
