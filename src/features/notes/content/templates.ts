import type { WrittenKind } from '../lib/compose';

/**
 * Starting lines, written for EverUs; the writer edits them freely. Good morning and good night start their kind of note
 * (`NOTE_TEMPLATES`); the rest are occasions for any letter (`OCCASION_TEMPLATES`, owner, 2026-11-23: "add more template
 * words not only for good morning or good night"), offered as "Need some words?" under the kind of note.
 */
export const NOTE_TEMPLATES: Record<Exclude<WrittenKind, 'note'>, readonly string[]> = {
  good_morning: [
    'I hope today is kind to you. I’ll be thinking of you through all of it.',
    'Waking up knowing you’re mine is still my favourite part of the day.',
    'Coffee, deep breath, and you. Have a beautiful day.',
    'Whatever today brings, you’ve got this. And you’ve got me.',
    'Just a small note to start your day: you are loved, completely.',
    'I can’t wait to hear about your day tonight.',
    'Good morning, love. Be gentle with yourself today; I’m rooting for you.',
    'The first thing on my mind this morning was you. It usually is.',
    'May your coffee be hot, your meetings short and your day full of small joys.',
    'Rise and shine, my favourite person. I’m proud of you already.',
  ],
  good_night: [
    'Sleep well. Today was better because you were in it.',
    'Rest now. I’ll be here in the morning, and every morning after.',
    'Thank you for today, the big parts and the small ones. Good night.',
    'Close your eyes and let the day go. I love you.',
    'Wherever you are tonight, you’re the last thing on my mind.',
    'Sweet dreams. Tomorrow we get to do it all again together.',
    'You did enough today. Now rest, and let me hold the worries for a while.',
    'I’m sending you the quietest, warmest good night I have.',
    'If you can’t sleep, think of me thinking of you. Good night, my love.',
    'The day is done and you did well. Sleep deeply.',
  ],
};

export const OCCASIONS = ['miss_you', 'love_you', 'thank_you', 'proud', 'sorry', 'cheer_up', 'flirty', 'anniversary', 'apart'] as const;
export type Occasion = (typeof OCCASIONS)[number];

export const OCCASION_TEMPLATES: Record<Occasion, readonly string[]> = {
  miss_you: [
    'I miss you in the small moments most: when something funny happens and you’re the first person I want to tell.',
    'I miss your voice, your laugh, the way the room feels when you’re in it.',
    'Nothing is wrong. I just miss you, and wanted you to know.',
    'Counting the hours until I see you again. It’s not working; it still feels far.',
    'Today I caught myself smiling at nothing. It was you I was thinking about.',
  ],
  love_you: [
    'I love you. No reason, no occasion, just the plain and certain truth of it.',
    'Out of everyone in the world, I’m so glad it’s you.',
    'You make ordinary days feel like something worth keeping.',
    'Loving you is the easiest thing I’ve ever done, and the best.',
    'I don’t say it enough, so here it is on paper: I love you, all of you.',
  ],
  thank_you: [
    'Thank you for the little things you do that you probably think I don’t notice. I notice.',
    'Thank you for being patient with me, and for staying soft when it would have been easier not to.',
    'I’m grateful for you today, and for the way you show up, every time.',
    'Thank you for choosing me. I try to choose you back every single day.',
    'You made a hard week lighter. I wanted you to know that.',
  ],
  proud: [
    'I’m so proud of you. I saw how hard you worked, even when no one else did.',
    'Watching you grow is one of my favourite things in the world.',
    'You did something difficult and you did it with grace. I’m in awe of you.',
    'However it turns out, I’m proud of how you showed up.',
    'You inspire me more than you know. Keep going, I’m right here.',
  ],
  sorry: [
    'I’m sorry. I was wrong, and I’m sorry it hurt you. I’d like to make it right.',
    'I’ve been thinking about what happened, and I owe you a real apology. No excuses.',
    'You matter more to me than being right. I’m sorry, and I’m listening whenever you’re ready.',
    'I’m sorry for how I made you feel. That isn’t who I want to be with you.',
    'I love you, and I’m sorry. Can we talk when you’re ready?',
  ],
  cheer_up: [
    'Rough day? Then let this be the soft place to land. I’m on your side, always.',
    'This will pass, and I’ll be right here until it does.',
    'You don’t have to be strong today. You can lean on me.',
    'Whatever is weighing on you, you don’t carry it alone. Not while I’m around.',
    'Take a deep breath. You are so much more capable than this day is making you feel.',
  ],
  flirty: [
    'Just a reminder that you’re ridiculously attractive and I’m ridiculously lucky.',
    'I’ve been thinking about you all day, and none of it was appropriate.',
    'You, me, and a lot of time together. That’s the plan when I see you next.',
    'Careful. Keep looking at me like that and I’ll forget what I was doing.',
    'I can’t wait to kiss you again. That’s all, that’s the note.',
  ],
  anniversary: [
    'Another year with you, and I’d choose every day of it again.',
    'Thank you for every memory we’ve made. I can’t wait for all the ones still ahead.',
    'Looking back at us, I see so much love, so much laughter, and so much growing. Happy anniversary.',
    'You’re my favourite chapter, and my favourite story to keep writing.',
    'Happy anniversary. I love who we are together.',
  ],
  apart: [
    'Distance is just a number on a map. You’re right here in my heart.',
    'One day we won’t have to say goodnight through a screen. Until then, I’m yours across every mile.',
    'Every day apart is a day closer to being together. I’m counting them all.',
    'I’m proud of us for making this work. It isn’t easy, and we’re doing it.',
    'Wherever I am, home is wherever you are. See you soon.',
  ],
};

export type TemplateGroupId = Exclude<WrittenKind, 'note'> | Occasion;

const GROUPS: Record<TemplateGroupId, readonly string[]> = { ...NOTE_TEMPLATES, ...OCCASION_TEMPLATES };

/** The first line of a group, or '' when the group is unknown. */
export function firstLine(group: TemplateGroupId): string {
  return GROUPS[group]?.[0] ?? '';
}

/** The next line of `group` after `current` (or the first), so "Another line" walks through them. */
export function nextLine(group: TemplateGroupId, current: string): string {
  const lines = GROUPS[group];
  if (!lines || lines.length === 0) return current;
  const index = lines.indexOf(current);
  return lines[(index + 1) % lines.length];
}

/** The next line after `current` for a quick kind (kept for the kinds' own "Another line"). */
export function nextTemplate(kind: Exclude<WrittenKind, 'note'>, current: string): string {
  return nextLine(kind, current);
}

/** Whether the words are one of ours untouched (so a new choice may replace them without losing anything). */
export function isTemplate(text: string): boolean {
  return Object.values(GROUPS).some((lines) => lines.includes(text));
}

/**
 * What the note says after the writer picks a line: it replaces an empty note or a line of ours, and is added after the
 * writer's own words, never over them.
 */
export function withLine(body: string, line: string): string {
  const current = body.trim();
  if (current === '' || isTemplate(body)) return line;
  return `${body.trimEnd()}\n\n${line}`;
}

/** The group a line belongs to, so "Another line" keeps walking the one the writer chose. */
export function groupOfLine(text: string): TemplateGroupId | null {
  for (const [group, lines] of Object.entries(GROUPS) as [TemplateGroupId, readonly string[]][]) {
    if (lines.includes(text)) return group;
  }
  return null;
}
