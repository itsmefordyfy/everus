import type { PlanKind, PlanStatus, PlanVote } from '@/db/schema';

import type { IdeaBudget, IdeaCategory } from './content/date-ideas';
import type { VoteSummary } from './lib/votes';

const KIND_LABELS: Record<PlanKind, string> = {
  date_idea: 'Date ideas',
  wishlist: 'Wishlist',
  bucket: 'Bucket list',
  travel: 'Travel',
  goal: 'Goals',
};

const KIND_SINGULAR: Record<PlanKind, string> = {
  date_idea: 'Date',
  wishlist: 'Wish',
  bucket: 'Bucket list',
  travel: 'Trip',
  goal: 'Goal',
};

const STATUS_LABELS: Record<PlanStatus, string> = { idea: 'Idea', planned: 'Planned', done: 'Done', skipped: 'Skipped' };

const VOTE_LABELS: Record<PlanVote, string> = { love: 'Love it', maybe: 'Maybe', no: 'Not for us' };

const NEW_TITLES: Record<PlanKind, string> = {
  date_idea: 'New date',
  wishlist: 'New wish',
  bucket: 'Bucket list',
  travel: 'New trip',
  goal: 'New goal',
};

const TITLE_LABELS: Record<PlanKind, string> = {
  date_idea: 'What’s the plan?',
  wishlist: 'What do you wish for?',
  bucket: 'Something to do together, someday',
  travel: 'Where to?',
  goal: 'The goal',
};

const TITLE_PLACEHOLDERS: Record<PlanKind, string> = {
  date_idea: 'Dinner at the little place by the river',
  wishlist: 'A record player',
  bucket: 'See the northern lights',
  travel: 'Kyoto in autumn',
  goal: 'Save for our own place',
};

const COLLECTION_EMPTY: Record<PlanKind, { title: string; body: string }> = {
  date_idea: { title: 'No date ideas yet', body: 'Save one from the deck, or add the one you keep mentioning.' },
  wishlist: { title: 'The wishlist is empty', body: 'Things you’d love, with a link and a price, so the other always has a gift idea.' },
  bucket: { title: 'Nothing on the bucket list', body: 'The big ones and the small ones: things to do together before you’re old and grey.' },
  travel: { title: 'No trips yet', body: 'The places you dream of, and the ones you’re booking.' },
  goal: { title: 'No goals yet', body: 'Something you’re working toward together, with a target date.' },
};

const BUDGET_LABELS: Record<IdeaBudget, string> = { free: 'Free', low: 'Low budget', medium: 'Medium budget', high: 'A splurge' };

export const IDEA_CATEGORY_LABELS: Record<IdeaCategory | 'all', string> = {
  all: 'All',
  home: 'At home',
  outdoors: 'Outdoors',
  food: 'Food',
  culture: 'Culture',
  adventure: 'Adventure',
  cozy: 'Cozy',
  free: 'Free',
  distance: 'Long distance',
};

export const IDEA_BUDGET_LABELS: Record<IdeaBudget | 'any', string> = { any: 'Any budget', free: 'Free', low: 'Low', medium: 'Medium', high: 'Splurge' };

/** Everything the plans feature says (English only). */
export const PLANS_STRINGS = {
  tab: {
    overline: 'Plans & dreams',
    title: 'Our plans',
    subtitle: 'Dates to look forward to, places to see, things to do together.',
    calendar: 'Open the calendar',
    add: 'Add a plan',
    ideas: 'Date ideas',
  },
  upNext: {
    title: 'Up next',
    laterTitle: 'After that',
    nothingTitle: 'Nothing planned yet',
    nothingBody: 'Pick an idea and give it a date. The next one is always worth looking forward to.',
    browseIdeas: 'Browse date ideas',
    wrapUpTitle: 'How did it go?',
    wrapUpBody: (count: number) => (count === 1 ? 'One date has passed. Mark it done or skip it.' : `${count} dates have passed. Mark them done or skip them.`),
  },
  calendarCard: {
    title: 'This month',
    seeAll: 'Calendar',
    summary: (count: number) => (count === 0 ? 'Nothing on the calendar yet' : count === 1 ? 'One thing on the calendar' : `${count} things on the calendar`),
  },
  budget: {
    title: 'Budget this month',
    caption: (count: number) => (count === 1 ? 'Across one plan' : `Across ${count} plans`),
    alsoIn: 'Also',
  },
  collections: {
    title: 'Collections',
    label: 'Collections',
    add: (kind: PlanKind) => `Add to ${KIND_LABELS[kind].toLowerCase()}`,
    addShort: 'Add',
    emptyTitle: (kind: PlanKind) => COLLECTION_EMPTY[kind].title,
    emptyBody: (kind: PlanKind) => COLLECTION_EMPTY[kind].body,
    browseIdeas: 'Browse the idea deck',
    showMore: (count: number) => `Show ${count} more`,
    showLess: 'Show less',
  },
  empty: {
    title: 'Plan your next chapter',
    body: 'Date nights, a wishlist, the trip you keep talking about. Start with an idea from the deck or add your own.',
    browse: 'Browse date ideas',
    add: 'Add your own',
  },
  kinds: KIND_LABELS,
  kindsSingular: KIND_SINGULAR,
  statuses: STATUS_LABELS,
  votes: VOTE_LABELS,
  voteSummary: (summary: VoteSummary, partnerName: string | null): string => {
    const partner = partnerName || 'your partner';
    switch (summary) {
      case 'none':
        return 'No votes yet';
      case 'bothLove':
        return 'You both love this';
      case 'leaningYes':
        return 'Leaning yes';
      case 'bothMaybe':
        return 'You’re both on the fence';
      case 'split':
        return 'You see this one differently';
      case 'notYet':
        return 'Not quite yet';
      case 'bothNo':
        return 'Neither of you is keen';
      case 'waitingForPartner':
        return `Waiting for ${partner}’s vote`;
      case 'yourTurn':
        return `${partner} voted. Your turn`;
    }
  },
  card: {
    open: (title: string) => `Open ${title}`,
    today: 'Today',
    tomorrow: 'Tomorrow',
    noTime: 'Time to be decided',
    yourVote: 'You',
    partnerVote: (name: string | null) => name || 'Partner',
    voteLabel: (who: string, vote: PlanVote | null) => (vote ? `${who}: ${VOTE_LABELS[vote]}` : `${who}: no vote yet`),
  },
  detail: {
    title: 'Plan',
    notFound: 'This plan is gone',
    notFoundBody: 'It may have been removed on the other phone.',
    edit: 'Edit',
    status: 'Status',
    statusLabel: 'Plan status',
    when: 'When',
    notPlanned: 'No date yet',
    planIt: 'Plan it',
    changeDate: 'Change the date',
    saveDate: 'Save the date',
    cancel: 'Cancel',
    date: 'Date',
    time: 'Time',
    targetDate: 'Target date',
    place: 'Place',
    link: 'Link',
    openLink: 'Open the link',
    budget: 'Budget',
    price: 'Price',
    notes: 'Notes',
    votesTitle: 'What you both think',
    myVote: 'Your vote',
    partnerVote: (name: string | null) => (name ? `${name}’s vote` : 'Your partner’s vote'),
    partnerNotVoted: 'Not voted yet',
    soloVotes: 'Your partner can vote once you’re connected.',
    addToCalendar: 'Add to phone calendar',
    addedToCalendar: 'Added to your calendar',
    calendarDenied: 'EverUs can’t reach your calendar. You can allow it in Settings.',
    openSettings: 'Open Settings',
    calendarFailed: 'It couldn’t be added to your calendar. Try again in a moment.',
    calendarNone: 'There’s no calendar on this phone EverUs can add to.',
    markDone: 'Mark done',
    skip: 'Skip it',
    reopen: 'Back to ideas',
    remove: 'Remove plan',
    removeTitle: (title: string) => `Remove “${title}”?`,
    removeBody: 'It’s removed for both of you, with its votes.',
    removeConfirm: 'Remove',
    doneTitle: 'Done. How was it?',
    doneBody: 'Keep it in your story: add the photos and a line about the day.',
    turnIntoMemory: 'Turn into a memory',
    seeMemory: 'See the memory',
    saveFailed: 'That didn’t save. Try again.',
    plannedFor: (date: string, time: string) => `${date} · ${time}`,
  },
  form: {
    sharingSection: 'Who sees it',
    newTitle: (kind: PlanKind) => NEW_TITLES[kind],
    editTitle: 'Edit plan',
    kind: 'Kind',
    title: (kind: PlanKind) => TITLE_LABELS[kind],
    titlePlaceholder: (kind: PlanKind) => TITLE_PLACEHOLDERS[kind],
    required: '(required)',
    titleRequired: 'Give it a name',
    notes: 'Notes',
    notesPlaceholder: 'Anything to remember',
    place: 'Place',
    placePlaceholder: 'Where',
    link: 'Link',
    linkPlaceholder: 'example.com',
    linkInvalid: 'Enter a web address, like example.com',
    budget: 'Budget',
    price: 'Price',
    budgetInvalid: 'Enter an amount, like 1500',
    currency: 'Currency',
    whenSection: 'When',
    setDate: 'Give it a date',
    targetDate: 'Target date',
    noDate: 'No date yet',
    clearDate: 'Remove the date',
    date: 'Date',
    time: 'Time',
    details: 'Details',
    save: 'Save',
    saveFailed: 'That didn’t save. Your words are still here; try again.',
    discardTitle: 'Discard this plan?',
    discardBody: 'What you typed won’t be saved.',
    discard: 'Discard',
    keepEditing: 'Keep editing',
    cancel: 'Cancel',
  },
  calendar: {
    title: 'Calendar',
    previous: 'Previous month',
    next: 'Next month',
    today: 'Today',
    weekdays: 'Days of the week',
    nothingOnDay: 'Nothing on this day yet.',
    addOnDay: 'Plan something for this day',
    legendPlan: 'Plans',
    legendMilestone: 'Milestones',
    legendAnniversary: 'Anniversary',
    legendBirthday: 'Birthdays',
    anniversary: (years: number) => (years === 1 ? 'Our first anniversary' : `Our anniversary · ${years} years`),
    birthday: (name: string, age: number | null) => (age ? `${name}’s birthday · ${age}` : `${name}’s birthday`),
    milestoneYears: (title: string, years: number | null) => (years ? `${title} · ${years} ${years === 1 ? 'year' : 'years'}` : title),
    dayLabel: (date: string, count: number) => (count === 0 ? date : `${date}, ${count === 1 ? 'one item' : `${count} items`}`),
    planSubtitle: (kind: string, time: string) => `${kind} · ${time}`,
    milestone: 'Milestone',
  },
  ideas: {
    title: 'Date ideas',
    categoryLabel: 'Kind of date',
    budgetLabel: 'Budget',
    shuffle: 'Shuffle',
    previous: 'Previous idea',
    next: 'Next idea',
    position: (index: number, count: number) => `${index} of ${count}`,
    save: 'Save to our ideas',
    saved: 'Saved to your ideas',
    open: 'Open',
    noneTitle: 'No ideas match',
    noneBody: 'Try another kind of date or a bigger budget.',
    reset: 'Show all ideas',
    budgetHint: (budget: IdeaBudget) => BUDGET_LABELS[budget],
    swipeHint: 'Swipe for the next idea',
  },
  reminders: {
    dayBeforeTitle: (title: string) => `Tomorrow: ${title}`,
    dayBeforeBody: (time: string, place: string | null) => (place ? `${time} at ${place}` : `At ${time}`),
    headsUpTitle: (title: string) => `Coming up: ${title}`,
    headsUpBody: (inDays: number, time: string, place: string | null) => `In ${inDays} days, ${time}${place ? ` at ${place}` : ''}.`,
    soonTitle: (title: string) => `${title} is in two hours`,
    soonBody: (place: string | null) => (place ? `See you at ${place}.` : 'Have a lovely time.'),
  },
  memoryTitleFallback: 'Our date',
  errorBody: 'Your plans are safe on this phone. Try again in a moment.',
};
