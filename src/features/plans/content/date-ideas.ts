/**
 * EverUs's idea deck: date ideas written for couples who are already together. Each has a category (where it
 * mostly belongs), a budget hint and extra tags; a tag that names another category lists it there too, and every
 * idea with a `free` budget shows under "Free". Ids are stable: a saved idea's plan id is `idea:<id>`.
 */

export type IdeaCategory = 'home' | 'outdoors' | 'food' | 'culture' | 'adventure' | 'cozy' | 'free' | 'distance';
export type IdeaBudget = 'free' | 'low' | 'medium' | 'high';

export type DateIdea = {
  id: string;
  title: string;
  description: string;
  category: IdeaCategory;
  budget: IdeaBudget;
  /** Other categories it fits, and a few words for what it is ("evening", "rainy-day"). */
  tags: readonly string[];
};

export const DATE_IDEAS: readonly DateIdea[] = [
  // At home
  { id: 'three-course-night', title: 'A three-course night in', description: 'Each of you cooks one course in secret; the third you make together. Dress for it.', category: 'home', budget: 'low', tags: ['food', 'evening'] },
  { id: 'home-film-festival', title: 'Your own film festival', description: 'Pick a director or a decade, write a tiny programme and screen two films with an intermission.', category: 'home', budget: 'low', tags: ['cozy', 'rainy-day'] },
  { id: 'photos-of-the-year', title: 'Ten photos of your year', description: 'Scroll back together and choose the ten pictures that tell your year best. Say why for each one.', category: 'home', budget: 'free', tags: ['cozy', 'memories'] },
  { id: 'living-room-dance', title: 'Living-room dance class', description: 'Push the sofa back and follow a beginner salsa or swing lesson online. Nobody is watching.', category: 'home', budget: 'free', tags: ['distance', 'playful'] },
  { id: 'build-something', title: 'Build something together', description: 'A bookshelf, a terrarium, a thousand-piece puzzle: anything that needs four hands and some patience.', category: 'home', budget: 'low', tags: ['rainy-day'] },
  { id: 'recreate-first-date', title: 'Recreate your first date', description: 'Same food, same music, the same questions you asked back then. Notice what has changed.', category: 'home', budget: 'low', tags: ['cozy', 'memories'] },
  { id: 'home-spa', title: 'Home spa evening', description: 'Warm towels, face masks, a slow playlist and both phones in another room.', category: 'home', budget: 'low', tags: ['cozy', 'evening'] },
  { id: 'blind-tasting', title: 'Blind taste test', description: 'Five chocolates, coffees or cheeses, tasted blindfolded. Score them, then argue about the winner.', category: 'home', budget: 'low', tags: ['food', 'playful'] },
  { id: 'letters-to-future-us', title: 'Letters to future you', description: 'Each write a letter to open on your next anniversary, and seal them away until then.', category: 'home', budget: 'free', tags: ['distance', 'cozy'] },
  { id: 'game-tournament', title: 'Board game tournament', description: 'Best of five across three games. The loser plans the next date.', category: 'home', budget: 'free', tags: ['playful', 'rainy-day'] },

  // Outdoors
  { id: 'catch-the-sunrise', title: 'Catch the sunrise', description: 'Set an early alarm, fill a flask with coffee and watch the light come up from somewhere high.', category: 'outdoors', budget: 'free', tags: ['morning'] },
  { id: 'proper-picnic', title: 'A proper picnic', description: 'Real plates, a good blanket, something sparkling, and nowhere else to be.', category: 'outdoors', budget: 'low', tags: ['food'] },
  { id: 'stargazing', title: 'Stargazing past the city lights', description: 'Drive until the sky gets dark, lie back on a blanket and use an app to name what you see.', category: 'outdoors', budget: 'low', tags: ['evening', 'adventure'] },
  { id: 'garden-wander', title: 'Botanical garden wander', description: 'Walk slowly, choose a favourite plant each and find out what it is called.', category: 'outdoors', budget: 'low', tags: ['culture'] },
  { id: 'bike-somewhere-new', title: 'Cycle to somewhere new', description: 'Rent bikes and ride to a café neither of you has tried. Take the long way back.', category: 'outdoors', budget: 'low', tags: ['adventure'] },
  { id: 'day-at-the-water', title: 'A day at the water', description: 'Beach, lake or river: swim, read, nap and repeat until the light goes.', category: 'outdoors', budget: 'medium', tags: ['summer'] },
  { id: 'market-brunch', title: 'Morning market, then brunch', description: 'Buy whatever looks best at the market and cook brunch with it at home.', category: 'outdoors', budget: 'low', tags: ['food', 'morning'] },
  { id: 'trail-with-a-view', title: 'A trail with a view', description: 'Choose a hike with a reward at the top and carry lunch up there.', category: 'outdoors', budget: 'free', tags: ['adventure'] },
  { id: 'fly-a-kite', title: 'Fly a kite', description: 'Find an open field on a windy afternoon. It is harder than it looks, and more fun.', category: 'outdoors', budget: 'low', tags: ['playful'] },
  { id: 'golden-hour', title: 'Golden hour somewhere high', description: 'A rooftop, a hill, the top floor of a car park: be there for the last hour of sun.', category: 'outdoors', budget: 'free', tags: ['evening'] },

  // Food
  { id: 'cooking-class', title: 'Take a cooking class', description: 'Learn one dish you will keep making together for years.', category: 'food', budget: 'medium', tags: ['culture'] },
  { id: 'street-food-crawl', title: 'Street food crawl', description: 'Five stalls, one bite each, scored out of ten. Share everything.', category: 'food', budget: 'low', tags: ['adventure'] },
  { id: 'new-cuisine', title: 'A cuisine you have never tried', description: 'Pick a country neither of you has eaten from and let the waiter choose.', category: 'food', budget: 'medium', tags: ['adventure'] },
  { id: 'breakfast-for-dinner', title: 'Breakfast for dinner', description: 'Pancakes at nine at night, in pyjamas, with every topping in the house.', category: 'food', budget: 'low', tags: ['home', 'cozy'] },
  { id: 'dessert-crawl', title: 'Dessert-only evening', description: 'Three places, one dessert at each, and no main course anywhere.', category: 'food', budget: 'medium', tags: ['evening'] },
  { id: 'bake-off', title: 'Bake-off for two', description: 'Same recipe, two bowls, one honest judge (a neighbour will do).', category: 'food', budget: 'low', tags: ['home', 'playful'] },
  { id: 'dress-up-dinner', title: 'The dress-up dinner', description: 'Book the place you have been saving for a special night, and dress like it is one.', category: 'food', budget: 'high', tags: ['evening'] },
  { id: 'coffee-crawl', title: 'Coffee crawl', description: 'Three cafés in one neighbourhood, one drink each, and a verdict at the end.', category: 'food', budget: 'low', tags: ['morning'] },

  // Culture
  { id: 'museum-after-dark', title: 'A museum after dark', description: 'Go on a late opening, take it slowly and choose one piece each to remember.', category: 'culture', budget: 'low', tags: ['evening'] },
  { id: 'small-venue-gig', title: 'Live music in a small room', description: 'A band you have never heard of, close enough to see their hands.', category: 'culture', budget: 'medium', tags: ['evening'] },
  { id: 'theatre-night', title: 'A night at the theatre', description: 'A play or a musical, a drink at the interval, and the walk home talking it over.', category: 'culture', budget: 'high', tags: ['evening'] },
  { id: 'bookshop-swap', title: 'Bookshop swap', description: 'Twenty minutes to choose a book for each other. Read it before the month is out.', category: 'culture', budget: 'low', tags: ['distance'] },
  { id: 'gallery-hop', title: 'Gallery hop', description: 'Small free galleries, one after another. Pick the piece you would hang at home.', category: 'culture', budget: 'free', tags: ['afternoon'] },
  { id: 'comedy-night', title: 'Comedy night', description: 'Stand-up or improv. Laughing at the same moment counts as quality time.', category: 'culture', budget: 'medium', tags: ['evening'] },
  { id: 'make-it-workshop', title: 'Make something in a workshop', description: 'Pottery, candle-making or printmaking. Keep the wonky result somewhere you will see it.', category: 'culture', budget: 'medium', tags: ['home'] },
  { id: 'tourists-at-home', title: 'Tourists in your own city', description: 'Take the walking tour you always skip and learn one story about where you live.', category: 'culture', budget: 'low', tags: ['outdoors'] },

  // Adventure
  { id: 'coin-toss-road-trip', title: 'A road trip with no plan', description: 'Toss a coin at every junction for two hours, then eat wherever you land.', category: 'adventure', budget: 'medium', tags: ['outdoors'] },
  { id: 'weekend-new-town', title: 'A weekend in a new town', description: 'Somewhere a few hours away that neither of you knows. No itinerary beyond the room.', category: 'adventure', budget: 'high', tags: ['travel'] },
  { id: 'indoor-climbing', title: 'Try indoor climbing', description: 'Take an intro session and belay each other. Trust, with a view.', category: 'adventure', budget: 'medium', tags: ['active'] },
  { id: 'paddle-day', title: 'Kayak or paddleboard', description: 'Rent a double kayak, or two boards, and find out who steers.', category: 'adventure', budget: 'medium', tags: ['outdoors'] },
  { id: 'night-under-canvas', title: 'A night under canvas', description: 'Camp somewhere with a fire pit and tell the stories you have not told yet.', category: 'adventure', budget: 'medium', tags: ['outdoors', 'evening'] },
  { id: 'escape-room', title: 'An escape room', description: 'One hour, one locked room, and a good look at how you solve things together.', category: 'adventure', budget: 'medium', tags: ['playful'] },
  { id: 'hot-springs', title: 'Hot springs day', description: 'Warm water, cold air, and a long lunch afterwards.', category: 'adventure', budget: 'medium', tags: ['cozy', 'travel'] },
  { id: 'snorkel', title: 'Snorkel together', description: 'Find a calm reef or a clear cove and point things out to each other underwater.', category: 'adventure', budget: 'high', tags: ['outdoors', 'travel'] },
  { id: 'yes-day', title: 'A yes day', description: 'For one day, say yes to every reasonable idea the other has. Take turns choosing.', category: 'adventure', budget: 'low', tags: ['playful'] },

  // Cozy
  { id: 'blanket-fort', title: 'Blanket fort night', description: 'Every cushion and fairy light you own, one film, and nobody gets out early.', category: 'cozy', budget: 'free', tags: ['home', 'rainy-day'] },
  { id: 'read-aloud', title: 'Read to each other', description: 'Choose a book together and take turns reading a chapter aloud each night.', category: 'cozy', budget: 'free', tags: ['home', 'distance'] },
  { id: 'rainy-day-cafe', title: 'Rainy-day café', description: 'Find a window seat, order something warm and stay far longer than you meant to.', category: 'cozy', budget: 'low', tags: ['rainy-day'] },
  { id: 'playlist-swap', title: 'Make each other a playlist', description: 'Ten songs that mean something. Listen together and tell the story behind each one.', category: 'cozy', budget: 'free', tags: ['distance', 'home'] },
  { id: 'candlelit-questions', title: 'Candlelit questions', description: 'Lights off, candles on, and the deepest questions you can think of, in turns.', category: 'cozy', budget: 'free', tags: ['home', 'evening', 'distance'] },
  { id: 'slow-morning', title: 'A slow morning', description: 'No alarm, breakfast in bed, a crossword between you and nowhere to be before noon.', category: 'cozy', budget: 'low', tags: ['home', 'morning'] },
  { id: 'read-old-messages', title: 'Read your first messages', description: 'Scroll back to your earliest conversations and read them aloud to each other.', category: 'cozy', budget: 'free', tags: ['home', 'memories', 'distance'] },
  { id: 'night-walk', title: 'Warm drinks and a night walk', description: 'Something hot in a cup and the quiet streets after dark.', category: 'cozy', budget: 'low', tags: ['outdoors', 'evening'] },

  // Free
  { id: 'library-date', title: 'Library date', description: 'Find the strangest book on the shelves for each other, then read the first page aloud.', category: 'free', budget: 'free', tags: ['culture', 'rainy-day'] },
  { id: 'people-watching', title: 'People-watching stories', description: 'Sit in a busy square and invent whole lives for the people passing by.', category: 'free', budget: 'free', tags: ['outdoors', 'playful'] },
  { id: 'free-concert', title: 'A free concert in the park', description: 'Check the city listings, bring a blanket and arrive early for a good patch of grass.', category: 'free', budget: 'free', tags: ['outdoors', 'culture'] },
  { id: 'volunteer-together', title: 'Volunteer together', description: 'A morning at an animal shelter, a beach clean-up or a food bank. Lunch afterwards.', category: 'free', budget: 'free', tags: ['outdoors'] },
  { id: 'memory-lane-walk', title: 'Walk your memory lane', description: 'Visit the places that matter in your story, in the order they happened.', category: 'free', budget: 'free', tags: ['outdoors', 'memories'] },
  { id: 'open-house-daydream', title: 'Open-house daydreaming', description: 'Visit a few open houses and plan the life you would live in each one.', category: 'free', budget: 'free', tags: ['playful'] },
  { id: 'skill-swap', title: 'Skill swap', description: 'Teach each other one thing you are good at, in thirty minutes each.', category: 'free', budget: 'free', tags: ['home', 'distance'] },

  // Long distance
  { id: 'synced-movie-night', title: 'Synced movie night', description: 'Press play at the same second, keep the call on and the popcorn ready on both ends.', category: 'distance', budget: 'free', tags: ['cozy', 'evening'] },
  { id: 'same-recipe-apart', title: 'Cook the same recipe apart', description: 'Same ingredients in two kitchens, on a video call. Compare the plates at the end.', category: 'distance', budget: 'low', tags: ['food', 'home'] },
  { id: 'virtual-museum', title: 'A virtual museum tour', description: 'Walk a great museum online together and each pick a room to guide the other through.', category: 'distance', budget: 'free', tags: ['culture'] },
  { id: 'real-letter', title: 'Send a real letter', description: 'Handwritten, posted, with something small and flat tucked inside.', category: 'distance', budget: 'low', tags: ['cozy'] },
  { id: 'play-online', title: 'Play a game online', description: 'A cooperative game or a slow game of chess over a call, with snacks on both sides.', category: 'distance', budget: 'free', tags: ['playful', 'home'] },
  { id: 'same-moon', title: 'Look at the same moon', description: 'Agree on a time, step outside wherever you are and describe what you see.', category: 'distance', budget: 'free', tags: ['outdoors', 'evening'] },
  { id: 'surprise-delivery', title: 'Surprise dinner delivery', description: 'Order their dinner to their door at the time you sit down to yours, and eat together on a call.', category: 'distance', budget: 'medium', tags: ['food'] },
  { id: 'plan-the-next-visit', title: 'Plan the next visit', description: 'Plan every hour of the next time you are together, down to the first breakfast.', category: 'distance', budget: 'free', tags: ['travel'] },
];

export const IDEA_CATEGORIES: readonly IdeaCategory[] = ['home', 'outdoors', 'food', 'culture', 'adventure', 'cozy', 'free', 'distance'];
