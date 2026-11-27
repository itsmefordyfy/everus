/**
 * Couple quizzes ("How well do you know me?"), written for EverUs. Each person answers every question about
 * themselves, then guesses the partner's answers; both are saved as one answer row per quiz (gate `quiz:<quizId>`), so
 * the partner's choices only arrive once mine, guesses included, are in (see `lib/quiz.ts`). Questions are phrased
 * without "you" or "me" so one wording serves both parts. Ids and option order are stable: answers store option
 * indexes, so never reorder options or questions; fix wording in place.
 */

export type QuizQuestion = { prompt: string; options: readonly [string, string, string, string] };

export type Quiz = { id: string; title: string; blurb: string; questions: readonly QuizQuestion[] };

export const QUIZZES: readonly Quiz[] = [
  {
    id: 'everyday',
    title: 'Everyday me',
    blurb: 'Mornings, habits and the small things that make a day.',
    questions: [
      { prompt: 'The best start to a morning', options: ['Coffee in silence', 'A slow breakfast', 'Exercise first', 'Five more minutes in bed'] },
      { prompt: 'A free evening is best spent', options: ['On the sofa with a show', 'Out with friends', 'On a hobby', 'Early to bed'] },
      { prompt: 'The go-to comfort food', options: ['Something with noodles or rice', 'Pizza or pasta', 'Something sweet', 'A home-cooked classic'] },
      { prompt: 'In a group, usually', options: ['The storyteller', 'The listener', 'The organiser', 'The one making everyone laugh'] },
      { prompt: 'The phone is mostly used for', options: ['Messages', 'Music or podcasts', 'Scrolling', 'Photos'] },
      { prompt: 'The chore least minded', options: ['Cooking', 'Laundry', 'Washing up', 'Tidying'] },
      { prompt: 'Running late usually means', options: ['Lost track of time', 'Couldn’t pick an outfit', 'One more thing to finish', 'Almost never late'] },
      { prompt: 'Favourite part of the weekend', options: ['Friday night', 'Saturday morning', 'Saturday night', 'Sunday afternoon'] },
      { prompt: 'Weather that feels best', options: ['Crisp and sunny', 'Warm and humid', 'Cool and rainy', 'Cold and cosy'] },
      { prompt: 'A small thing that brightens a bad day', options: ['A kind message', 'A good snack', 'Fresh air', 'A nap'] },
    ],
  },
  {
    id: 'comfort',
    title: 'Comfort and care',
    blurb: 'What helps on hard days, and how love lands best.',
    questions: [
      { prompt: 'When stressed, what helps most', options: ['Talking it through', 'Some time alone', 'A distraction', 'A hug and no advice'] },
      { prompt: 'The kind of gesture that means the most', options: ['Kind words', 'Time together', 'A thoughtful surprise', 'Help with something'] },
      { prompt: 'When sick, the ideal care is', options: ['Soup and check-ins', 'Being left to sleep', 'Company and a film', 'Someone handling everything'] },
      { prompt: 'After an argument, what helps first', options: ['Space to cool down', 'An apology', 'A joke to break the ice', 'Talking it out now'] },
      { prompt: 'The most relaxing sound', options: ['Rain', 'The sea', 'A favourite song', 'Quiet'] },
      { prompt: 'Feeling low usually shows as', options: ['Going quiet', 'Getting busy', 'Needing company', 'Getting snappy'] },
      { prompt: 'The best way to celebrate good news', options: ['A nice dinner', 'Telling everyone', 'A quiet toast at home', 'Buying a small treat'] },
      { prompt: 'Recharging after a long week means', options: ['A whole day at home', 'Time in nature', 'Seeing friends', 'A long sleep'] },
      { prompt: 'The biggest comfort in a hard season', options: ['Knowing someone is there', 'Practical help', 'Things to look forward to', 'Routine'] },
      { prompt: 'Favourite way to say sorry', options: ['Saying it plainly', 'A small gift', 'Doing something helpful', 'A long hug'] },
    ],
  },
  {
    id: 'favourites',
    title: 'Taste and favourites',
    blurb: 'Food, films, places and the things that feel like home.',
    questions: [
      { prompt: 'The dream holiday', options: ['Beach and sun', 'A big city', 'Mountains and forests', 'A long road trip'] },
      { prompt: 'Favourite kind of film', options: ['Comedy', 'Drama', 'Thriller or mystery', 'Animation'] },
      { prompt: 'Favourite meal of the day', options: ['Breakfast', 'Lunch', 'Dinner', 'Late-night snack'] },
      { prompt: 'The music that gets played most', options: ['Pop', 'Rock or indie', 'R&B or hip-hop', 'Something calm'] },
      { prompt: 'Best kind of dessert', options: ['Chocolate anything', 'Fruit-based', 'Ice cream', 'Something pastry'] },
      { prompt: 'A perfect date night', options: ['Dinner somewhere new', 'Cooking at home', 'A show or a gig', 'A long walk and talk'] },
      { prompt: 'Favourite season', options: ['Spring', 'Summer', 'Autumn', 'Winter'] },
      { prompt: 'Favourite drink', options: ['Coffee', 'Tea', 'Something fizzy', 'Juice or a smoothie'] },
      { prompt: 'The most-loved room at home', options: ['The kitchen', 'The bedroom', 'The living room', 'Anywhere outside'] },
      { prompt: 'A dream pet', options: ['A dog', 'A cat', 'Something unusual', 'No pets, thanks'] },
    ],
  },
  {
    id: 'dreams',
    title: 'Dreams and plans',
    blurb: 'Hopes for the years ahead, big and small.',
    questions: [
      { prompt: 'Where to live one day', options: ['A big city', 'A quiet town', 'By the sea', 'Somewhere abroad'] },
      { prompt: 'A dream to tick off first', options: ['Travel somewhere far', 'Learn something new', 'Build a home', 'Start a project'] },
      { prompt: 'Retirement looks like', options: ['Travelling', 'A garden and slow mornings', 'Still working on a passion', 'Volunteering'] },
      { prompt: 'With a surprise windfall, first', options: ['Save it', 'Travel', 'Fix up home', 'Treat the people we love'] },
      { prompt: 'The most important thing in a home', options: ['Light', 'Space', 'Location', 'Character'] },
      { prompt: 'A skill to master', options: ['Cooking', 'A language', 'An instrument', 'Something creative'] },
      { prompt: 'The ideal number of trips a year', options: ['One big one', 'A few short ones', 'As many as possible', 'Home is the holiday'] },
      { prompt: 'A five-year hope', options: ['More time together', 'Less stress', 'A big milestone', 'A new adventure'] },
      { prompt: 'The way to mark a big anniversary', options: ['A trip', 'A party', 'Something quiet for two', 'A meaningful gift'] },
      { prompt: 'What success means most', options: ['Freedom', 'Security', 'Making a difference', 'Being happy day to day'] },
    ],
  },
  {
    id: 'tick',
    title: 'How I tick',
    blurb: 'Personality, quirks and the way one mind works.',
    questions: [
      { prompt: 'Decisions are usually made', options: ['Quickly, on instinct', 'After lots of research', 'After asking others', 'At the last minute'] },
      { prompt: 'The biggest pet peeve', options: ['Lateness', 'Mess', 'Loud chewing', 'Being interrupted'] },
      { prompt: 'In a crisis, the first reaction', options: ['Stay calm and plan', 'Act fast', 'Call someone', 'Freeze, then cope'] },
      { prompt: 'The secret guilty pleasure', options: ['Reality TV', 'Junk food', 'Online shopping', 'Sleeping in'] },
      { prompt: 'Most likely to be found', options: ['Reading', 'On a screen', 'Cooking or making something', 'Out and about'] },
      { prompt: 'Biggest strength', options: ['Patience', 'Humour', 'Determination', 'Kindness'] },
      { prompt: 'A superpower of choice', options: ['Teleporting', 'Reading minds', 'Stopping time', 'Flying'] },
      { prompt: 'With a free afternoon and no plans', options: ['Make plans', 'Nap', 'Go for a wander', 'Start a project'] },
      { prompt: 'Most likely to cry at', options: ['A film', 'A wedding', 'A song', 'Almost never'] },
      { prompt: 'The thing most often lost', options: ['Keys', 'Phone', 'Earphones', 'Track of time'] },
    ],
  },
];

const BY_ID = new Map(QUIZZES.map((quiz) => [quiz.id, quiz]));

export function quizById(id: string): Quiz | null {
  return BY_ID.get(id) ?? null;
}
