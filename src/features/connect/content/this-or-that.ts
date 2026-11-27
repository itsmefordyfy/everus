/**
 * This or That pairs, written for EverUs. Ids are stable (an answer's gate is `tot:<id>`): never renumber or reuse one.
 */

export type ThisOrThatPair = { id: string; a: string; b: string };

const PAIRS: [string, string, string][] = [
  ['tot-01', 'Sunrise', 'Sunset'],
  ['tot-02', 'Beach holiday', 'Mountain cabin'],
  ['tot-03', 'Cook at home', 'Dinner out'],
  ['tot-04', 'Early bird', 'Night owl'],
  ['tot-05', 'Coffee', 'Tea'],
  ['tot-06', 'Plan every detail', 'See where the day goes'],
  ['tot-07', 'Film night in', 'Concert out'],
  ['tot-08', 'Handwritten letter', 'Long voice message'],
  ['tot-09', 'City break', 'Road trip'],
  ['tot-10', 'Breakfast in bed', 'Brunch at a café'],
  ['tot-11', 'Rainy day indoors', 'Sunny day outdoors'],
  ['tot-12', 'Big party', 'Dinner for four'],
  ['tot-13', 'Surprise gift', 'Gift you chose together'],
  ['tot-14', 'Dancing in the kitchen', 'Singing in the car'],
  ['tot-15', 'Board games', 'Video games'],
  ['tot-16', 'Museum afternoon', 'Market wander'],
  ['tot-17', 'Sweet', 'Savoury'],
  ['tot-18', 'Window seat', 'Aisle seat'],
  ['tot-19', 'Old favourite restaurant', 'Somewhere brand new'],
  ['tot-20', 'Talk it out now', 'Sleep on it first'],
  ['tot-21', 'Picnic in the park', 'Rooftop drinks'],
  ['tot-22', 'Cosy jumper weather', 'Summer evenings'],
  ['tot-23', 'Book club for two', 'Cooking class for two'],
  ['tot-24', 'Photos of places', 'Photos of people'],
  ['tot-25', 'Hike to a view', 'Drive to a view'],
  ['tot-26', 'Spontaneous trip', 'Trip planned for months'],
  ['tot-27', 'Pizza', 'Noodles'],
  ['tot-28', 'Quiet anniversary', 'Big celebration'],
  ['tot-29', 'Live music', 'Stand-up comedy'],
  ['tot-30', 'Garden', 'Balcony with a view'],
  ['tot-31', 'Cuddle on the sofa', 'Walk around the block'],
  ['tot-32', 'Text all day', 'One long call at night'],
  ['tot-33', 'Ice cream', 'Warm cookies'],
  ['tot-34', 'Hotel with a pool', 'Tiny guesthouse with character'],
  ['tot-35', 'Learn a language', 'Learn an instrument'],
  ['tot-36', 'Matching outfits', 'Never, ever'],
  ['tot-37', 'Stargazing', 'Watching the city lights'],
  ['tot-38', 'Cook together', 'One cooks, one tidies'],
  ['tot-39', 'Weekend lie-in', 'Early weekend adventure'],
  ['tot-40', 'Photo album', 'Video montage'],
  ['tot-41', 'Dog', 'Cat'],
  ['tot-42', 'Snow trip', 'Tropical trip'],
  ['tot-43', 'Sleep with the window open', 'Window shut tight'],
  ['tot-44', 'Fancy dinner', 'Street food crawl'],
  ['tot-45', 'Bookshop browse', 'Record shop browse'],
  ['tot-46', 'Watch the series together', 'Binge it alone, then talk'],
  ['tot-47', 'Volunteer together', 'Take a class together'],
  ['tot-48', 'Long bath', 'Long shower'],
  ['tot-49', 'Spicy', 'Mild'],
  ['tot-50', 'Sunday market', 'Sunday at home'],
  ['tot-51', 'Write a song for me', 'Paint a picture of me'],
  ['tot-52', 'Slow dance', 'Wild dance'],
  ['tot-53', 'Camping under the stars', 'Glamping with a real bed'],
  ['tot-54', 'Keep a journal', 'Keep a photo diary'],
  ['tot-55', 'Celebrate the small wins', 'Save it for the big ones'],
  ['tot-56', 'Morning walk', 'Evening walk'],
  ['tot-57', 'Fresh flowers', 'A plant that lasts'],
  ['tot-58', 'Plan the holiday', 'Be surprised by the holiday'],
  ['tot-59', 'Beach bonfire', 'Fireplace at home'],
  ['tot-60', 'Grow old in the city', 'Grow old in the countryside'],
];

export const THIS_OR_THAT: readonly ThisOrThatPair[] = PAIRS.map(([id, a, b]) => ({ id, a, b }));

const BY_ID = new Map(THIS_OR_THAT.map((pair) => [pair.id, pair]));

export function thisOrThatById(id: string): ThisOrThatPair | null {
  return BY_ID.get(id) ?? null;
}
