const plural = (count: number, one: string, many: string) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

/** Every word the Year in Love recap says (English only; no AI writes any of it). */
export const RECAP_STRINGS = {
  title: 'Year in Love',
  row: { title: 'Year in Love', subtitle: 'Your year together, as a story' },
  intro: 'Built from the memories, milestones and notes you kept together.',
  yearPicker: 'Year',
  stats: {
    memories: (count: number) => (count === 1 ? 'memory' : 'memories'),
    photos: (count: number) => (count === 1 ? 'photo' : 'photos'),
    notes: (count: number) => (count === 1 ? 'note exchanged' : 'notes exchanged'),
    hearts: (count: number) => (count === 1 ? 'heart sent' : 'hearts sent'),
    questions: (count: number) => (count === 1 ? 'daily question answered together' : 'daily questions answered together'),
    milestones: (count: number) => (count === 1 ? 'milestone' : 'milestones'),
  },
  hero: { kicker: 'Our year in love', fallbackNames: 'You two' },
  headline: {
    memories: (year: number, count: number) => (count === 1 ? `In ${year} you made a memory together` : `In ${year} you made ${count.toLocaleString('en-US')} memories together`),
    milestones: (year: number, count: number) => `In ${year} you marked ${plural(count, 'milestone', 'milestones')} together`,
    closeness: (year: number) => `In ${year} you stayed close, one note at a time`,
    empty: (year: number) => `Your ${year} together`,
  },
  together: {
    byEnd: (days: number, year: number) => `${plural(days, 'day', 'days')} together by the end of ${year}`,
    soFar: (days: number) => `${plural(days, 'day', 'days')} together so far`,
  },
  months: MONTHS,
  busiestMonth: (month: number, count: number) => `${MONTHS[month - 1]} was your busiest month, with ${plural(count, 'memory', 'memories')}.`,
  places: (count: number) => (count === 1 ? 'You made memories in one place' : `You made memories in ${count} places`),
  firstMemory: 'Your first memory of the year',
  lastMemory: 'The latest one',
  highlights: { title: 'Moments to keep', favouriteHint: 'Your favourites come first.' },
  milestones: {
    title: 'Milestones you reached',
    yearly: (ordinalYear: string, title: string) => `${ordinalYear} ${title}`,
    anniversary: 'Anniversary',
  },
  closeness: {
    title: 'Close, even when apart',
    notes: (sent: number, received: number) => `You sent ${plural(sent, 'note', 'notes')} and received ${received.toLocaleString('en-US')}.`,
    hearts: (sent: number, received: number) => `You sent ${plural(sent, 'heart', 'hearts')} and received ${received.toLocaleString('en-US')}.`,
    questions: (count: number) => `You answered ${plural(count, 'daily question', 'daily questions')} together.`,
    privacy: 'Only the counts are used here, never what you wrote.',
  },
  closing: (year: number) => `Here’s to ${year + 1}, together.`,
  leftOut: 'Memories and milestones marked “Only me” are left out, so you both get the same story.',
  empty: {
    title: 'A quiet year so far',
    message: 'There isn’t much to tell for this year yet. Add a memory, mark a milestone or send a note, and your story will build itself here.',
    action: 'Add a memory',
  },
  sparse: 'A small story so far. Every memory you add makes it richer.',
  share: {
    card: 'Share as a card',
    pdf: 'Share as a PDF',
    preparingCard: 'Making your card…',
    preparingPdf: 'Making your story…',
    preparing: (done: number, total: number) => `Preparing photos ${done} of ${total}…`,
    cardTitle: 'Share your Year in Love card',
    pdfTitle: 'Share your Year in Love',
    failed: 'The recap couldn’t be made. Try again in a moment.',
    unavailable: 'Sharing isn’t available on this phone.',
  },
  pdf: { cover: 'Year in Love', page: { numbers: 'The year in numbers' } },
  a11y: {
    year: (year: number) => `Year ${year}`,
    photo: (title: string) => `Photo from ${title}`,
  },
} as const;
