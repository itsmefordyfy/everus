import { describe, expect, test } from '@jest/globals';

import { buildWidgetProps, buildWidgetTimeline, timelineDays, type WidgetSource } from './widget-data';

const SOURCE: WidgetSource = {
  startDate: '2021-02-14',
  myName: 'Sam',
  partnerName: 'Alex',
  coupleTitle: null,
  photo: 'file:///widgets/cover.jpg',
  questions: { '2026-11-22': 'What made you smile today?', '2026-11-23': 'Where should we go next?' },
  plans: [],
  unreadNotes: 0,
  heart: null,
  heartFelt: null,
  visits: { free: null, freeNote: null, plans: [] },
};
const OPTIONS = { accent: 'rose' as const, plus: true };

/** Strips undefined/null the way the shared store would refuse them. */
const hasNull = (value: unknown): boolean => value === null || (typeof value === 'object' && value !== null && Object.values(value).some(hasNull));

describe('widget data', () => {
  test("shows the day's count, names, start and the parts", () => {
    const props = buildWidgetProps(SOURCE, '2026-11-22', OPTIONS);
    expect(props.ready).toBe(true);
    expect(props.count).toBe('2,107');
    expect(props.countLabel).toBe('days together');
    expect(props.names).toBe('Sam & Alex');
    expect(props.since).toBe('Since Feb 14, 2021');
    expect(props.parts).toBe('5 years · 9 months · 8 days');
    expect(props.question).toBe('What made you smile today?');
    expect(props.photo).toBe('file:///widgets/cover.jpg');
  });

  test('counts down to the next anniversary, and celebrates the day itself', () => {
    const before = buildWidgetProps(SOURCE, '2027-02-13', OPTIONS);
    expect(before.annivCount).toBe('1');
    expect(before.annivUnit).toBe('day to go');
    expect(before.annivTitle).toBe('Your 6th anniversary');
    const day = buildWidgetProps(SOURCE, '2027-02-14', OPTIONS);
    expect(day.annivToday).toBe(true);
    expect(day.annivCount).toBe('Today');
    expect(day.annivInline).toBe('Your 6th anniversary is today');
  });

  test('a leap-day start counts its anniversary on Feb 28', () => {
    const props = buildWidgetProps({ ...SOURCE, startDate: '2024-02-29' }, '2027-02-27', OPTIONS);
    expect(props.annivCount).toBe('1');
    expect(props.annivTitle).toBe('Your 3rd anniversary');
  });

  test('the couple title wins over the names; no start date invites the owner', () => {
    const props = buildWidgetProps({ ...SOURCE, coupleTitle: 'The Riveras', startDate: null }, '2026-11-22', OPTIONS);
    expect(props.names).toBe('The Riveras');
    expect(props.ready).toBe(false);
    expect(props.count).toBeUndefined();
  });

  test('never writes a null (the shared store refuses them)', () => {
    const props = buildWidgetProps({ startDate: null, myName: null, partnerName: null, coupleTitle: null, photo: null, questions: {}, plans: [], unreadNotes: 0, heart: null, heartFelt: null, visits: { free: null, freeNote: null, plans: [] } }, '2026-11-22', OPTIONS);
    expect(hasNull(props)).toBe(false);
    expect(props.names).toBeUndefined();
    expect(props.photo).toBeUndefined();
  });

  test('Free keeps the basic widgets (days, lamp, quick actions); the others say Plus', () => {
    expect(buildWidgetProps(SOURCE, '2026-11-22', { ...OPTIONS, plus: false }).locked).toEqual(['anniversary', 'photo', 'question', 'plan', 'notes', 'visit']);
    expect(buildWidgetProps(SOURCE, '2026-11-22', OPTIONS).locked).toBeUndefined();
  });

  test("a week of entries, each at its day's midnight, with that day's question", () => {
    const now = new Date(2026, 10, 22, 15, 30);
    const entries = buildWidgetTimeline(SOURCE, now, OPTIONS);
    expect(entries).toHaveLength(7);
    expect(entries[0].date).toBe(now);
    expect(entries[1].date).toEqual(new Date(2026, 10, 23));
    expect(entries.map((entry) => entry.day)).toEqual(timelineDays(now));
    expect(entries[1].props.question).toBe('Where should we go next?');
    expect(entries[2].props.question).toBeUndefined();
    expect(entries[1].props.count).toBe('2,108');
  });

  test('colors follow the accent, in both schemes', () => {
    const rose = buildWidgetProps(SOURCE, '2026-11-22', OPTIONS).palettes!;
    const sage = buildWidgetProps(SOURCE, '2026-11-22', { ...OPTIONS, accent: 'sage' }).palettes!;
    expect(rose.light.background).toBe('#FAF7F2');
    expect(rose.dark.background).toBe('#19171C');
    expect(sage.light.primary).not.toBe(rose.light.primary);
  });
});

describe('new widgets: heart lamp, next plan, love notes', () => {
  const NOW = new Date(2026, 10, 24, 10, 0, 0);

  test('the lamp glows while a heart from the partner is waiting, and says who sent it', () => {
    const heart = { id: 'n1', at: NOW.getTime() - 5 * 60_000 };
    const props = buildWidgetProps({ ...SOURCE, heart }, '2026-11-24', OPTIONS, NOW);
    expect(props.lampWaiting).toBe(true);
    expect(props.lampTitle).toBe('Alex sent you a heart');
    expect(props.lampHint).toBe('Touch the lamp to feel it');
  });

  test('the lamp rests when there is no heart, it was already felt, or it is old', () => {
    const rest = buildWidgetProps(SOURCE, '2026-11-24', OPTIONS, NOW);
    expect(rest.lampWaiting).toBe(false);
    expect(rest.lampTitle).toBe('Heart lamp');
    expect(rest.lampHint).toBe('Touch to light Alex’s');
    const heart = { id: 'n1', at: NOW.getTime() - 60_000 };
    expect(buildWidgetProps({ ...SOURCE, heart, heartFelt: 'n1' }, '2026-11-24', OPTIONS, NOW).lampWaiting).toBe(false);
    expect(buildWidgetProps({ ...SOURCE, heart: { id: 'n2', at: NOW.getTime() - 3 * 3_600_000 } }, '2026-11-24', OPTIONS, NOW).lampWaiting).toBe(false);
  });

  test('a waiting heart gets a later entry that puts the lamp to rest when it grows old', () => {
    const heart = { id: 'n1', at: NOW.getTime() - 5 * 60_000 };
    const entries = buildWidgetTimeline({ ...SOURCE, heart }, NOW, OPTIONS);
    expect(entries[0].props.lampWaiting).toBe(true);
    const expiry = entries.find((entry) => entry.date.getTime() === heart.at + 30 * 60_000);
    expect(expiry?.props.lampWaiting).toBe(false);
    // In time order, so WidgetKit shows each in turn.
    expect(entries.map((entry) => entry.date.getTime())).toEqual([...entries.map((entry) => entry.date.getTime())].sort((a, b) => a - b));
    // No waiting heart: still one entry a day.
    expect(buildWidgetTimeline(SOURCE, NOW, OPTIONS)).toHaveLength(7);
  });

  test('the next plan is the first one that has not passed, counted from the day shown', () => {
    const plans = [
      { title: 'Old picnic', day: '2026-11-20' },
      { title: 'Dinner at Lila’s', day: '2026-11-26' },
      { title: 'Beach weekend', day: '2026-12-05' },
    ];
    const soon = buildWidgetProps({ ...SOURCE, plans }, '2026-11-24', OPTIONS, NOW);
    expect(soon.planTitle).toBe('Dinner at Lila’s');
    expect(soon.planCount).toBe('2');
    expect(soon.planUnit).toBe('days to go');
    expect(soon.planDate).toBe('Thu, Nov 26');
    const today = buildWidgetProps({ ...SOURCE, plans }, '2026-11-26', OPTIONS);
    expect(today.planCount).toBe('Today');
    // The day after it, the next one takes over.
    expect(buildWidgetProps({ ...SOURCE, plans }, '2026-11-27', OPTIONS).planTitle).toBe('Beach weekend');
    // Nothing planned: an invitation, not a blank.
    const none = buildWidgetProps(SOURCE, '2026-11-24', OPTIONS, NOW);
    expect(none.planTitle).toBeUndefined();
    expect(none.planEmpty).toBe('Nothing planned yet. Open EverUs to plan a date.');
  });

  test('love notes count the unread ones and say so kindly', () => {
    expect(buildWidgetProps({ ...SOURCE, unreadNotes: 3 }, '2026-11-24', OPTIONS, NOW)).toMatchObject({ notesCount: '3', notesTitle: '3 unread love notes', notesHint: 'From Alex' });
    expect(buildWidgetProps({ ...SOURCE, unreadNotes: 1 }, '2026-11-24', OPTIONS, NOW).notesTitle).toBe('1 unread love note');
    const none = buildWidgetProps(SOURCE, '2026-11-24', OPTIONS, NOW);
    expect(none.notesCount).toBe('0');
    expect(none.notesTitle).toBe('No new love notes');
    expect(none.notesHint).toBe('Write one to Alex');
  });

  test('on Free the lamp and the quick actions stay free like what they open, the rest are Plus', () => {
    const locked = buildWidgetProps(SOURCE, '2026-11-24', { ...OPTIONS, plus: false }, NOW).locked;
    expect(locked).toEqual(expect.arrayContaining(['anniversary', 'photo', 'question', 'plan', 'notes', 'visit']));
    expect(locked).not.toContain('lamp');
    expect(locked).not.toContain('actions');
    expect(locked).not.toContain('days');
  });

  test('the quick actions open the lamp, a new note, today’s question and a new memory', () => {
    const props = buildWidgetProps(SOURCE, '2026-11-24', OPTIONS, NOW);
    expect(props.urls).toMatchObject({ lamp: 'everus:///lamp', newNote: 'everus:///notes/new', question: 'everus:///connect/question', newMemory: 'everus:///memory/new' });
    expect(props.text).toMatchObject({ actionHeart: 'Send a heart', actionNote: 'Write a note', actionMemory: 'Add a memory' });
  });

  test('nothing in the new props is null (the shared store cannot hold it)', () => {
    const props = buildWidgetProps({ ...SOURCE, unreadNotes: 2, heart: { id: 'n1', at: NOW.getTime() - 1000 }, plans: [{ title: 'Dinner', day: '2026-11-26' }] }, '2026-11-24', OPTIONS, NOW);
    expect(hasNull(props)).toBe(false);
  });
});

describe('Next visit widget (Long distance, EverUs Pro)', () => {
  const VISITS: WidgetSource['visits'] = {
    free: null,
    freeNote: null,
    plans: [
      { id: 'v1', starts_on: '2026-12-05', ends_on: '2026-12-12', booked: 1, route: 'Manila to Naga' },
      { id: 'v2', starts_on: '2027-02-01', ends_on: null, booked: 0, route: null },
    ],
  };
  const withVisits = (visits: WidgetSource['visits']): WidgetSource => ({ ...SOURCE, visits });

  test('counts down to the earliest planned visit, with its date and route', () => {
    const props = buildWidgetProps(withVisits(VISITS), '2026-11-25', OPTIONS);
    expect(props.visitCount).toBe('10');
    expect(props.visitUnit).toBe('days to go');
    expect(props.visitDate).toBe('Sat, Dec 5');
    expect(props.visitTitle).toBe('Manila to Naga');
    expect(props.visitInline).toBe('Together in 10 days');
    expect(props.visitToday).toBe(false);
    expect(props.visitEmpty).toBeUndefined();
  });

  test('the date set on Long distance wins while it is ahead, with its own note', () => {
    const props = buildWidgetProps(withVisits({ ...VISITS, free: '2026-12-20', freeNote: 'Christmas at home' }), '2026-11-25', OPTIONS);
    expect(props.visitCount).toBe('25');
    expect(props.visitTitle).toBe('Christmas at home');
  });

  test('says Today! on the day, and a visit under way counts as today', () => {
    const onTheDay = buildWidgetProps(withVisits(VISITS), '2026-12-05', OPTIONS);
    expect(onTheDay).toMatchObject({ visitCount: 'Today!', visitUnit: 'you’re together', visitInline: 'Together today!', visitToday: true });
    expect(buildWidgetProps(withVisits(VISITS), '2026-12-08', OPTIONS).visitToday).toBe(true);
    // The day after it ends, the next visit takes over.
    expect(buildWidgetProps(withVisits(VISITS), '2026-12-13', OPTIONS).visitCount).toBe('50');
  });

  test('with no visit it invites the owner, and writes no null', () => {
    const props = buildWidgetProps(withVisits({ free: null, freeNote: null, plans: [] }), '2026-11-25', OPTIONS);
    expect(props.visitCount).toBeUndefined();
    expect(props.visitEmpty).toBe('No visit planned yet. Open EverUs to plan one.');
    expect(hasNull(props)).toBe(false);
  });

  test('a Free phone gets no visit data at all, only the locked flag', () => {
    const props = buildWidgetProps(withVisits(VISITS), '2026-11-25', { ...OPTIONS, plus: false });
    expect(props.locked).toContain('visit');
    expect(props.visitCount).toBeUndefined();
    expect(props.visitEmpty).toBeUndefined();
    expect(props.visitTitle).toBeUndefined();
  });

  test('the week of entries turns the count over at midnight', () => {
    const entries = buildWidgetTimeline(withVisits(VISITS), new Date(2026, 11, 3, 10, 0), OPTIONS);
    expect(entries.slice(0, 4).map((entry) => entry.props.visitCount)).toEqual(['2', '1', 'Today!', 'Today!']);
  });
});

