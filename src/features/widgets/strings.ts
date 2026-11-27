/** Words on the Home Screen and Lock Screen widgets (English only). The widget gallery's names are in app.json. */
export const widgetStrings = {
  brand: 'EverUs',
  daysTogether: (count: number) => (count === 1 ? 'day together' : 'days together'),
  daysShort: (count: number) => (count === 1 ? 'day' : 'days'),
  daysTogetherInline: (count: string, total: number) => `${count} ${total === 1 ? 'day' : 'days'} together`,
  since: (date: string) => `Since ${date}`,
  parts: (years: number, months: number, days: number) =>
    [years > 0 ? `${years} ${years === 1 ? 'year' : 'years'}` : null, months > 0 ? `${months} ${months === 1 ? 'month' : 'months'}` : null, `${days} ${days === 1 ? 'day' : 'days'}`]
      .filter(Boolean)
      .join(' · '),
  names: (mine: string, partner: string | null) => (partner ? `${mine} & ${partner}` : mine),
  anniversaryLabel: 'Next anniversary',
  anniversaryTitle: (years: number) => `Your ${ordinal(years)} anniversary`,
  anniversaryToday: 'Today',
  anniversaryTodayUnit: 'is the day',
  anniversaryTodayTitle: (years: number) => `Happy ${ordinal(years)} anniversary`,
  daysToGo: (count: number) => (count === 1 ? 'day to go' : 'days to go'),
  anniversaryInline: (years: number, inDays: number) =>
    inDays === 0 ? `Your ${ordinal(years)} anniversary is today` : `${ordinal(years)} anniversary in ${inDays} ${inDays === 1 ? 'day' : 'days'}`,
  questionLabel: 'Today’s question',
  questionEmpty: 'Open EverUs for today’s question.',
  emptyTitle: 'Your story starts here',
  emptyHint: 'Open EverUs and add the day it all began.',
  photoHint: 'Add a cover photo in EverUs.',
  sampleNames: 'You & Me',
  partnerFallback: 'Your partner',
  lampLabel: 'Heart lamp',
  lampTitle: 'Heart lamp',
  lampHint: (name: string) => `Touch to light ${name}’s`,
  lampWaitingTitle: (name: string) => `${name} sent you a heart`,
  lampWaitingHint: 'Touch the lamp to feel it',
  planLabel: 'Next plan',
  planEmpty: 'Nothing planned yet. Open EverUs to plan a date.',
  notesLabel: 'Love notes',
  notesTitle: (count: number) => (count === 0 ? 'No new love notes' : `${count} unread love ${count === 1 ? 'note' : 'notes'}`),
  notesFrom: (name: string) => `From ${name}`,
  notesWrite: (name: string) => `Write one to ${name}`,
  actionHeart: 'Send a heart',
  actionNote: 'Write a note',
  actionQuestion: 'Answer today’s question',
  actionMemory: 'Add a memory',
  visitLabel: 'Next visit',
  visitEmpty: 'No visit planned yet. Open EverUs to plan one.',
  visitToday: 'Today!',
  visitTodayUnit: 'you’re together',
  visitInline: (inDays: number) => (inDays === 0 ? 'Together today!' : `Together in ${inDays} ${inDays === 1 ? 'day' : 'days'}`),
  lockedTitle: 'EverUs Pro',
  lockedHint: 'This widget comes with EverUs Pro. Open EverUs to see it.',
};

function ordinal(value: number): string {
  const mod100 = value % 100;
  const suffix = mod100 >= 11 && mod100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[value % 10] ?? 'th';
  return `${value}${suffix}`;
}
