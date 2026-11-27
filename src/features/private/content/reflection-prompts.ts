/**
 * Reflection prompts for the private journal, written for EverUs (2026-11-22). Each id is stored on the entry
 * (`journal_entries.prompt_id`), so ids never change and a retired prompt keeps its line here; add new ones at the
 * end of their theme with the next free number.
 */

export type PromptTheme = 'today' | 'us' | 'growing' | 'joy' | 'ahead' | 'gently';

export type ReflectionPrompt = { id: string; theme: PromptTheme; text: string };

export const PROMPT_THEMES: readonly PromptTheme[] = ['today', 'us', 'growing', 'joy', 'ahead', 'gently'];

export const REFLECTION_PROMPTS: readonly ReflectionPrompt[] = [
  // Today
  { id: 'r01', theme: 'today', text: 'What moment from today do you want to remember a year from now?' },
  { id: 'r02', theme: 'today', text: 'When did you feel most like yourself today?' },
  { id: 'r03', theme: 'today', text: 'What drained you today, and what gave you energy back?' },
  { id: 'r04', theme: 'today', text: 'What did you need today that you didn’t say out loud?' },
  { id: 'r05', theme: 'today', text: 'Describe today in three words, then tell the story behind one of them.' },
  { id: 'r06', theme: 'today', text: 'What small thing went better than you expected?' },
  { id: 'r07', theme: 'today', text: 'If today had a soundtrack, what would be playing?' },
  { id: 'r08', theme: 'today', text: 'What are you still carrying from today that you could set down?' },

  // Us
  { id: 'r09', theme: 'us', text: 'When did you feel closest to your partner this week?' },
  { id: 'r10', theme: 'us', text: 'What is something your partner did lately that you haven’t thanked them for yet?' },
  { id: 'r11', theme: 'us', text: 'What do you love about the way the two of you handle hard days?' },
  { id: 'r12', theme: 'us', text: 'Which version of your partner did you fall for first, and which one do you love now?' },
  { id: 'r13', theme: 'us', text: 'What tradition of yours would you never want to lose?' },
  { id: 'r14', theme: 'us', text: 'What does feeling cared for look like to you right now?' },
  { id: 'r15', theme: 'us', text: 'Where do you two make each other better?' },
  { id: 'r16', theme: 'us', text: 'What would you like more of in your relationship this month?' },
  { id: 'r17', theme: 'us', text: 'What is a small habit of your partner’s that quietly makes you smile?' },
  { id: 'r18', theme: 'us', text: 'Write about a time you felt truly understood by them.' },

  // Growing
  { id: 'r19', theme: 'growing', text: 'What is something you understand now that you didn’t a year ago?' },
  { id: 'r20', theme: 'growing', text: 'Which of your own habits are you proud of lately?' },
  { id: 'r21', theme: 'growing', text: 'What is a belief about yourself you are ready to let go of?' },
  { id: 'r22', theme: 'growing', text: 'When did you last surprise yourself?' },
  { id: 'r23', theme: 'growing', text: 'What are you learning about how you love?' },
  { id: 'r24', theme: 'growing', text: 'What boundary has been good for you, even if it was hard to keep?' },
  { id: 'r25', theme: 'growing', text: 'What would you tell yourself from five years ago?' },
  { id: 'r26', theme: 'growing', text: 'Where are you being too hard on yourself right now?' },

  // Joy
  { id: 'r27', theme: 'joy', text: 'What made you laugh recently, really laugh?' },
  { id: 'r28', theme: 'joy', text: 'Which ordinary part of your life feels like a gift lately?' },
  { id: 'r29', theme: 'joy', text: 'Describe a place where you feel completely at ease.' },
  { id: 'r30', theme: 'joy', text: 'What is a smell, song or taste that takes you straight back to a happy time?' },
  { id: 'r31', theme: 'joy', text: 'Who made your week a little lighter, and how?' },
  { id: 'r32', theme: 'joy', text: 'What simple pleasure did you enjoy today without rushing?' },
  { id: 'r33', theme: 'joy', text: 'Write about a memory with your partner that still makes you grin.' },
  { id: 'r34', theme: 'joy', text: 'What are you looking forward to, however small?' },

  // Looking ahead
  { id: 'r35', theme: 'ahead', text: 'What would make next week feel well spent?' },
  { id: 'r36', theme: 'ahead', text: 'Picture an ordinary Sunday five years from now. What does it look like?' },
  { id: 'r37', theme: 'ahead', text: 'Which dream have you been quietly putting off?' },
  { id: 'r38', theme: 'ahead', text: 'What do you hope people say about the two of you someday?' },
  { id: 'r39', theme: 'ahead', text: 'What is one thing you want to try together this year?' },
  { id: 'r40', theme: 'ahead', text: 'What kind of home do you want to build, beyond the walls?' },
  { id: 'r41', theme: 'ahead', text: 'What do you want to protect time for in the months ahead?' },

  // Gently hard
  { id: 'r42', theme: 'gently', text: 'What is weighing on you that you haven’t found words for yet?' },
  { id: 'r43', theme: 'gently', text: 'Is there a conversation you’ve been avoiding? What makes it hard?' },
  { id: 'r44', theme: 'gently', text: 'When did you last feel unseen, and what would have helped?' },
  { id: 'r45', theme: 'gently', text: 'What do you wish you had said differently recently?' },
  { id: 'r46', theme: 'gently', text: 'What are you afraid of losing, and what does that fear tell you about what matters?' },
  { id: 'r47', theme: 'gently', text: 'What would forgiving yourself for something look like this week?' },
  { id: 'r48', theme: 'gently', text: 'What do you need to hear today? Write it to yourself.' },
];

const BY_ID = new Map(REFLECTION_PROMPTS.map((prompt) => [prompt.id, prompt]));

export function promptById(id: string | null | undefined): ReflectionPrompt | null {
  return id ? (BY_ID.get(id) ?? null) : null;
}

/**
 * A prompt to start with, different from `exclude` (the one showing now). `random` is injectable so tests can pick
 * deterministically.
 */
export function randomPrompt(exclude?: string | null, random: () => number = Math.random): ReflectionPrompt {
  const pool = REFLECTION_PROMPTS.filter((prompt) => prompt.id !== exclude);
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}
