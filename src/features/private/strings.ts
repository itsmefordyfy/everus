import type { JournalKind } from '@/db/schema';

import type { PromptTheme } from './content/reflection-prompts';

/** "New journal entry", "New gratitude"…: the kinds as they read inside a sentence. */
const PRIVATE_KIND_LOWER: Record<JournalKind, string> = {
  entry: 'journal entry',
  gratitude: 'gratitude',
  reflection: 'reflection',
  note: 'note',
};

/** Every word the private space says (English only). */
export const PRIVATE_STRINGS = {
  title: 'Just for you',
  headerTitle: 'Private space',
  intro: 'This space stays on this phone. It is never shared or synced, your partner can’t see it, and Evy never reads it unless you choose to show her something.',
  write: 'Write',
  newEntry: 'New entry',
  back: 'Back',

  kinds: {
    entry: 'Journal',
    gratitude: 'Gratitude',
    reflection: 'Reflection',
    note: 'Note',
  } satisfies Record<JournalKind, string>,
  /** The filter chips name the groups in the plural. */
  kindFilters: {
    all: 'All',
    entry: 'Journal',
    gratitude: 'Gratitude',
    reflection: 'Reflections',
    note: 'Notes',
  } satisfies Record<JournalKind | 'all', string>,
  writeKind: {
    entry: 'Write a journal entry',
    gratitude: 'Write down what you’re grateful for',
    reflection: 'Answer a reflection prompt',
    note: 'Jot down a private note',
  } satisfies Record<JournalKind, string>,

  mood: {
    title: 'How are you today?',
    subtitle: 'One check a day, only for you.',
    chosen: (level: string) => `Today feels ${level.toLowerCase()}.`,
    levels: { 1: 'Heavy', 2: 'Low', 3: 'Steady', 4: 'Good', 5: 'Bright' } satisfies Record<1 | 2 | 3 | 4 | 5, string>,
    pick: (level: string) => `Today feels ${level.toLowerCase()}`,
    noteLabel: 'A few words about today',
    notePlaceholder: 'Optional',
    saveFailed: 'Your mood couldn’t be saved. Try again.',
    clear: 'Clear',
  },

  chart: {
    title: 'Last 30 days',
    empty: 'Check in on a few days and your month will take shape here.',
    summary: (logged: number, average: string | null, most: string | null) =>
      logged === 0
        ? 'Mood over the last 30 days: nothing logged yet.'
        : `Mood over the last 30 days: ${logged} ${logged === 1 ? 'day' : 'days'} logged${average ? `, average ${average}` : ''}${most ? `, most often ${most.toLowerCase()}` : ''}.`,
    logged: (count: number) => `${count} of 30 days`,
    mostOften: (level: string) => `Mostly ${level.toLowerCase()}`,
    axisTop: 'Bright',
    axisBottom: 'Heavy',
  },

  entries: {
    title: 'Your pages',
    searchLabel: 'Search your pages',
    searchPlaceholder: 'Search',
    clearSearch: 'Clear search',
    untitled: 'Untitled',
    count: (count: number) => (count === 1 ? '1 entry' : `${count} entries`),
    moodLabel: (level: string) => `Mood: ${level}`,
    open: (title: string) => `Open ${title}`,
  },

  empty: {
    title: 'Your first page',
    message: 'Write a few lines about today, a thank-you, or a thought you want to keep. Nobody else will read it.',
    action: 'Write your first entry',
    filteredTitle: 'Nothing matches',
    filteredMessage: 'No pages match that search or filter.',
    clearFilters: 'Clear filters',
  },

  lock: {
    rowTitle: (method: string) => `Lock with ${method}`,
    rowSubtitle: 'Ask before the private space opens',
    footer: 'When it’s on, the private space asks again each time you open it, and after the app has been away for more than a minute.',
    lockedTitle: 'Your private space is locked',
    lockedMessage: (method: string) => `Unlock with ${method} to read and write.`,
    unlock: 'Unlock',
    notNow: 'Not now',
    prompt: 'Unlock your private space',
    confirmPrompt: 'Turn on the lock for your private space',
    unavailableTitle: 'Your phone has no passcode',
    unavailableMessage: 'Set a passcode (or Face ID or a fingerprint) in your phone’s settings, then come back to unlock.',
    cannotTurnOn: 'Set a passcode on this phone first, then the private space can be locked.',
    openSettings: 'Open Settings',
    failed: 'That didn’t work. Try again.',
    methods: {
      faceId: 'Face ID',
      touchId: 'Touch ID',
      biometrics: 'fingerprint or face',
      passcode: 'your passcode',
    },
  },

  backup: {
    line: 'Your private space lives only on this phone. If the phone is lost, so are these pages, unless you keep a copy.',
    action: 'Keep a copy',
    short: 'Only on this phone. Back it up in Us → Backup & export.',
  },

  editor: {
    newTitle: (kind: JournalKind) => `New ${PRIVATE_KIND_LOWER[kind]}`,
    editTitle: 'Edit entry',
    kindLabel: 'Kind',
    titleLabel: 'Title',
    titlePlaceholder: 'Optional',
    bodyLabel: 'Your words',
    bodyPlaceholder: 'Write freely. Only you will read this.',
    gratitudeHeading: 'Three things I’m grateful for',
    gratitudeTemplate: '1. \n2. \n3. ',
    moodLabel: 'Mood',
    moodHint: 'Optional',
    promptLabel: 'Prompt',
    anotherPrompt: 'Another prompt',
    choosePrompt: 'Choose a prompt',
    save: 'Save',
    remove: 'Remove entry',
    removeTitle: 'Remove this entry?',
    removeMessage: 'It’s only on this phone, so it can’t be brought back.',
    removeConfirm: 'Remove',
    emptyError: 'Write something before saving.',
    saveFailed: 'This entry couldn’t be saved. Your words are still here; try again.',
    removeFailed: 'This entry couldn’t be removed. Try again.',
    discardTitle: 'Discard this entry?',
    discardMessage: 'What you wrote since opening it will be lost.',
    discardConfirm: 'Discard',
    keepEditing: 'Keep writing',
    notFoundTitle: 'This entry is gone',
    notFoundMessage: 'It may have been removed.',
    close: 'Close',
    cancel: 'Cancel',
    written: (date: string) => `Written ${date}`,
  },

  promptThemes: {
    today: 'Today',
    us: 'Us',
    growing: 'Growing',
    joy: 'Joy',
    ahead: 'Looking ahead',
    gently: 'Gently hard',
  } satisfies Record<PromptTheme, string>,

  share: {
    action: (name: string) => `Share with ${name}`,
    partnerFallback: 'your partner',
    title: (name: string) => `Share this with ${name}?`,
    message: (name: string, text: string) =>
      `${name} will get a love note with exactly these words:\n\n“${text}”\n\nThe note is theirs to keep. This entry stays private here, and its mood and date aren’t shared.`,
    soloMessage: (name: string, text: string) =>
      `A love note with exactly these words will wait for ${name} and reach them once you’re connected:\n\n“${text}”\n\nThis entry stays private here, and its mood and date aren’t shared.`,
    confirm: 'Share as a love note',
    done: (name: string) => `Shared with ${name} as a love note. This entry is still private.`,
    failed: 'The note couldn’t be shared. Try again.',
    saveFirst: 'Save your changes first, then you can share this entry.',
    tooLong: 'This entry is longer than a love note can be. Shorten it to share it.',
    viewNote: 'View note',
  },
} as const;
