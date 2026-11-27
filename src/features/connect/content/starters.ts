/**
 * Conversation starters, written for EverUs: open questions for a dinner, a drive or a walk. Nothing is saved; the deck
 * is shuffled on the phone.
 */

export type StarterTheme = 'getting-deeper' | 'just-for-fun' | 'us-two' | 'the-future' | 'growing-up' | 'curious-minds' | 'date-night' | 'road-trip';

export type Starter = { id: string; theme: StarterTheme; text: string };

export const STARTER_THEMES: readonly StarterTheme[] = ['us-two', 'getting-deeper', 'just-for-fun', 'the-future', 'growing-up', 'curious-minds', 'date-night', 'road-trip'];

const BY_THEME: Record<StarterTheme, string[]> = {
  'us-two': [
    'What is a small thing we do that you would never want to give up?',
    'Which version of us has been your favourite so far?',
    'What is something we have figured out together that took a while?',
    'If our relationship had seasons, which one are we in now?',
    'What do you think our friends notice about us?',
    'What is a habit of ours you want to keep for decades?',
    'What do we do better as a team than alone?',
    'Which of our traditions would you defend to anyone?',
    'What is a moment you felt we were really on the same side?',
    'What does a good week look like for us?',
  ],
  'getting-deeper': [
    'What is something you are quietly proud of this year?',
    'Which experience changed you the most in your twenties, or in the last ten years?',
    'What do you wish you had known earlier about yourself?',
    'When do you feel most at peace?',
    'What is something you have never fully explained to anyone?',
    'What is a lesson you learned the hard way?',
    'What is the kindest thing a stranger ever did for you?',
    'What do you find beautiful that others might overlook?',
    'Which of your habits would your younger self find surprising?',
    'What is a question you are still trying to answer about your life?',
  ],
  'just-for-fun': [
    'What is the most useless talent you have?',
    'If you could only eat three foods forever, what are they?',
    'What is the worst haircut you have ever had?',
    'If you were a kitchen appliance, which would you be?',
    'What is the oddest job you would secretly enjoy?',
    'Which film could you quote from start to finish?',
    'What would your entrance song be?',
    'What is the weirdest thing you believed as a child?',
    'If animals could talk, which would be the rudest?',
    'What is the most fun you have ever had for free?',
  ],
  'the-future': [
    'What do you want more of in the next year?',
    'What is a tradition you want to start in the next five years?',
    'Where do you picture yourself on a typical Tuesday in ten years?',
    'What would you love to have learned by this time next year?',
    'What is a place you want to see before you turn sixty?',
    'What would make you feel settled?',
    'What is a project you would like us to take on someday?',
    'How do you want to feel when you look back on this year?',
    'What is something you want to be braver about?',
    'What is one small change that would make our days better?',
  ],
  'growing-up': [
    'What did a perfect day look like when you were ten?',
    'Who was your favourite teacher, and why?',
    'What smell takes you straight back to childhood?',
    'What were you famous for in your family?',
    'What was your first job, and what did you learn from it?',
    'What did you want to be when you grew up?',
    'Which family meal do you remember most?',
    'What was your room like as a teenager?',
    'Who did you look up to most as a kid?',
    'What is a childhood rule you thought was unfair?',
  ],
  'curious-minds': [
    'If you could master any subject overnight, which would it be?',
    'Which historical period would you visit for a day?',
    'What is a topic you could talk about for an hour?',
    'What invention do you wish existed?',
    'Which book or film changed how you think?',
    'What is a mystery you would love solved?',
    'If you could ask one person from history a question, who and what?',
    'What is something you changed your opinion on recently?',
    'What is the best piece of advice you have ever been given?',
    'Which skill do you admire in other people?',
  ],
  'date-night': [
    'What would our perfect date be if it lasted a whole day?',
    'Which of our dates would you redo exactly the same?',
    'What is a date idea we keep saying we will do?',
    'What is the best meal we have shared?',
    'What would you order if we came back here next year?',
    'What is the most romantic thing you have seen in a film?',
    'Which song would you dedicate to me tonight?',
    'What made you smile today?',
    'What is something new you would like to try together this month?',
    'What is the best compliment you have ever received?',
  ],
  'road-trip': [
    'Which three songs must be on our road-trip playlist?',
    'What is your ideal road-trip snack?',
    'What town would you love to stop in for no reason?',
    'Would you rather drive all night or stop every hour?',
    'What is the best view you have ever seen from a car?',
    'If we drove until the road ended, where would we end up?',
    'What is a podcast or audiobook we should listen to together?',
    'What do you notice first in a new place?',
    'Which travel memory of yours never gets old?',
    'Where would you go if we left right now?',
  ],
};

export const STARTERS: readonly Starter[] = STARTER_THEMES.flatMap((theme) => BY_THEME[theme].map((text, index) => ({ id: `${theme}-${String(index + 1).padStart(2, '0')}`, theme, text })));
