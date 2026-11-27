import type { MilestoneKind } from '@/db/schema';

/** English ordinals: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, 102nd. */
export function ordinal(value: number): string {
  const hundreds = value % 100;
  if (hundreds >= 11 && hundreds <= 13) return `${value}th`;
  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Every word the milestones feature shows (English only). */
export const MILESTONE_STRINGS = {
  title: 'Milestones',
  newTitle: 'New milestone',
  editTitle: 'Milestone',
  add: 'Add a milestone',
  addShort: 'Add',
  upcoming: 'Coming up',
  timeline: 'Our timeline',
  timelineHint: 'The moments your story is made of.',
  empty: {
    title: 'The moments that made you',
    message: 'Your first date, the day you moved in, the yes. Keep them here and EverUs will remember them with you.',
    action: 'Add your first milestone',
  },
  notFound: 'This milestone is gone',
  notFoundMessage: 'It may have been removed on the other phone.',
  kinds: {
    first_date: 'First date',
    anniversary: 'Anniversary',
    engagement: 'Engagement',
    wedding: 'Wedding',
    birthday: 'Birthday',
    moved_in: 'Moved in',
    custom: 'Something else',
  } satisfies Record<MilestoneKind, string>,
  /** What a fresh form's title says for a kind, so the owner rarely types it. */
  suggestedTitles: {
    first_date: 'Our first date',
    anniversary: 'Our anniversary',
    engagement: 'We got engaged',
    wedding: 'Our wedding',
    birthday: 'Birthday',
    moved_in: 'We moved in together',
    custom: '',
  } satisfies Record<MilestoneKind, string>,
  form: {
    sectionMoment: 'The moment',
    photo: {
      section: 'Photo',
      add: 'Add a photo',
      hint: 'One photo for this milestone. It shows on its card.',
      title: 'Your photo',
      change: 'Choose another photo',
      remove: 'Remove the photo',
      failed: 'That photo couldn’t be added. Try another one.',
      take: 'Take a photo',
      choose: 'Choose from library',
    },
    sectionReminder: 'Remember it',
    sectionMore: 'More',
    sectionSharing: 'Who sees it',
    kind: 'Kind',
    titleLabel: 'Title (required)',
    titlePlaceholder: 'e.g. The night we met',
    date: 'Date (required)',
    datePlaceholder: 'Pick a day',
    repeats: 'Every year',
    repeatsHint: 'Count down to it each year, like an anniversary.',
    remind: 'Remind us',
    remindHint: 'A notification on this phone, at 9 in the morning.',
    remindWhen: 'When',
    note: 'Note',
    notePlaceholder: 'What you want to remember about it',
    memory: 'Linked memory',
    memoryPlaceholder: 'None',
    memoryClear: 'Unlink memory',
    memoryPickerEmpty: 'No memories yet. Add one in Our Story and link it here.',
    save: 'Save',
    remove: 'Remove milestone',
    errors: {
      title: 'Give it a title.',
      titleLong: 'Keep the title under 80 characters.',
      date: 'Pick the day it happened.',
      saveFailed: 'Could not save. Everything you typed is still here; try again.',
      removeFailed: 'Could not remove it. Try again.',
    },
    discardTitle: 'Discard changes?',
    discardMessage: 'What you typed in this milestone will be lost.',
    discard: 'Discard',
    keepEditing: 'Keep editing',
    cancel: 'Cancel',
  },
  remindOptions: [
    { days: 0, label: 'On the day' },
    { days: 1, label: '1 day before' },
    { days: 3, label: '3 days before' },
    { days: 7, label: '1 week before' },
    { days: 14, label: '2 weeks before' },
    { days: 30, label: '1 month before' },
  ] as const,
  removeConfirm: {
    title: (name: string) => `Remove “${name}”?`,
    message: 'It is removed from both phones. A linked memory stays in your story.',
    confirm: 'Remove',
  },
  countdown: (inDays: number) => (inDays === 0 ? 'Today' : inDays === 1 ? 'Tomorrow' : `in ${plural(inDays, 'day', 'days')}`),
  /** "5 years" under a yearly milestone's countdown; nothing for its first time. */
  yearsOn: (years: number) => (years > 0 ? `${plural(years, 'year', 'years')}` : null),
  yearsAgo: (years: number) => (years <= 0 ? 'This year' : `${plural(years, 'year', 'years')} ago`),
  birthdayOf: (name: string) => `${name}’s birthday`,
  turns: (age: number) => `turns ${age}`,
  linkedMemory: 'Linked memory',
  yearly: 'Every year',
  reminderOn: (label: string) => `Reminder · ${label.toLowerCase()}`,
  accessibilityRow: (title: string, when: string, countdown: string | null) => [title, when, countdown].filter(Boolean).join(', '),
  reminders: {
    anniversaryTitle: (years: number) => `Happy ${ordinal(years)} anniversary`,
    anniversaryBody: (names: string, years: number) => `${names}: ${plural(years, 'year', 'years')} together today.`,
    anniversarySoonTitle: (years: number) => `Your ${ordinal(years)} anniversary is coming`,
    anniversarySoonBody: (inDays: number) => `It’s ${MILESTONE_STRINGS.countdown(inDays)}. Time to plan something?`,
    milestoneTodayBody: (years: number) => (years > 0 ? `${plural(years, 'year', 'years')} today.` : 'It’s today.'),
    milestoneSoonBody: (inDays: number) => `Coming up ${MILESTONE_STRINGS.countdown(inDays)}.`,
    monthsaryTitle: (months: number) => `Happy ${ordinal(months)} monthsary`,
    monthsaryBody: (names: string, months: number) => `${names}: ${plural(months, 'month', 'months')} together today.`,
    monthsarySoonTitle: (months: number) => `Your ${ordinal(months)} monthsary is coming`,
    monthsarySoonBody: (inDays: number) => `It’s ${MILESTONE_STRINGS.countdown(inDays)}.`,
    birthdayTitle: (name: string) => `${name}’s birthday is today`,
    birthdayBody: 'A good day to say it out loud.',
    birthdaySoonTitle: (name: string) => `${name}’s birthday is coming`,
    birthdaySoonBody: (inDays: number) => `It’s ${MILESTONE_STRINGS.countdown(inDays)}.`,
  },
};
