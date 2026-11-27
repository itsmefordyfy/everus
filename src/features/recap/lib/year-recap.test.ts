import { describe, expect, it } from '@jest/globals';

import { buildYearRecap, localDayOfIso, milestoneOccurrenceIn, recapYears, type RecapInput, type RecapMemory, type RecapMilestone } from './year-recap';

const NOW = new Date(2026, 10, 25, 12, 0, 0);

/** An ISO timestamp for a LOCAL date and time, so the tests hold in any time zone the phone is in. */
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).toISOString();

let counter = 0;
function memory(happenedOn: string, extra: Partial<RecapMemory> = {}): RecapMemory {
  counter += 1;
  return {
    id: `m${counter}`,
    title: `Memory ${counter}`,
    happenedOn,
    placeName: null,
    isFavorite: false,
    isPrivate: false,
    photoCount: 1,
    videoCount: 0,
    createdAt: `${happenedOn}T12:00:00.000Z`,
    cover: { mediaId: `p${counter}`, kind: 'photo', uri: `documents://m${counter}.jpg`, thumbUri: null },
    ...extra,
  };
}

function milestone(id: string, date: string, extra: Partial<RecapMilestone> = {}): RecapMilestone {
  return { id, title: `Milestone ${id}`, date, kind: 'custom', repeatsYearly: false, isPrivate: false, ...extra };
}

const empty: RecapInput = { startDate: null, memories: [], milestones: [], notes: [], answers: [] };

describe('buildYearRecap', () => {
  it('says so kindly for a year with nothing in it', () => {
    const recap = buildYearRecap(empty, 2026, NOW);
    expect(recap.hasData).toBe(false);
    expect(recap.sparse).toBe(false);
    expect(recap.headline).toBe('Your 2026 together');
    expect(recap.stats).toEqual([]);
    expect(recap.highlights).toEqual([]);
    expect(recap.memories.first).toBeNull();
    expect(recap.memories.busiestMonth).toBeNull();
  });

  it('uses correct plurals in the headline and the stats', () => {
    const one = buildYearRecap({ ...empty, memories: [memory('2026-03-01')] }, 2026, NOW);
    expect(one.headline).toBe('In 2026 you made a memory together');
    expect(one.stats.map((stat) => `${stat.value} ${stat.label}`)).toEqual(['1 memory', '1 photo']);

    const many = buildYearRecap({ ...empty, memories: Array.from({ length: 42 }, (_, index) => memory(`2026-0${(index % 9) + 1}-10`)) }, 2026, NOW);
    expect(many.headline).toBe('In 2026 you made 42 memories together');
  });

  it('falls back to milestones, then to notes, for the headline', () => {
    expect(buildYearRecap({ ...empty, milestones: [milestone('a', '2026-02-14'), milestone('b', '2026-05-01')] }, 2026, NOW).headline).toBe('In 2026 you marked 2 milestones together');
    expect(buildYearRecap({ ...empty, milestones: [milestone('a', '2026-02-14')] }, 2026, NOW).headline).toBe('In 2026 you marked 1 milestone together');
    expect(buildYearRecap({ ...empty, notes: [{ kind: 'note', sentByMe: true, at: at(2026, 4, 2) }] }, 2026, NOW).headline).toBe('In 2026 you stayed close, one note at a time');
  });

  it('is a small story when there is only a little', () => {
    const recap = buildYearRecap({ ...empty, memories: [memory('2026-06-06'), memory('2026-06-07')] }, 2026, NOW);
    expect(recap.hasData).toBe(true);
    expect(recap.sparse).toBe(true);
  });

  it('summarises a busy year', () => {
    const memories = [
      memory('2026-01-05', { isFavorite: true, photoCount: 3, placeName: 'Manila' }),
      memory('2026-03-02', { placeName: 'naga' }),
      memory('2026-03-09', { placeName: ' Naga ', videoCount: 1 }),
      memory('2026-03-20', { placeName: 'Legazpi', photoCount: 5 }),
      memory('2026-07-04', { cover: null, photoCount: 0 }),
      memory('2026-11-01', { isFavorite: true, photoCount: 2 }),
      memory('2025-12-31'),
      memory('2027-01-01'),
    ];
    const recap = buildYearRecap(
      {
        startDate: '2024-02-14',
        memories,
        milestones: [milestone('first', '2024-02-14', { kind: 'first_date', repeatsYearly: true }), milestone('trip', '2026-08-20'), milestone('later', '2026-12-25')],
        notes: [],
        answers: [],
      },
      2026,
      NOW,
    );
    expect(recap.memories.count).toBe(6);
    expect(recap.memories.photos).toBe(3 + 1 + 1 + 5 + 0 + 2);
    expect(recap.memories.videos).toBe(1);
    expect(recap.memories.favourites).toBe(2);
    expect(recap.memories.first?.date).toBe('2026-01-05');
    expect(recap.memories.last?.date).toBe('2026-11-01');
    expect(recap.memories.busiestMonth).toEqual({ month: 3, count: 3 });
    expect(recap.places).toEqual(['naga', 'Legazpi', 'Manila']);
    expect(recap.placeCount).toBe(3);
    // Favourites first, then most pictures; a memory with no photo is never a highlight; shown oldest first.
    expect(recap.highlights.map((item) => item.date)).toEqual(['2026-01-05', '2026-03-02', '2026-03-09', '2026-03-20', '2026-11-01']);
    expect(recap.highlights.length).toBeLessThanOrEqual(6);
    // The yearly first-date marks its return; the December one hasn't happened yet.
    expect(recap.milestones.map((item) => [item.id, item.years])).toEqual([
      ['first', 2],
      ['trip', 0],
    ]);
    expect(recap.daysTogether).toEqual({ days: 1015, endsOn: '2026-11-25', isNow: true });
  });

  it('keeps at most six highlights, favourites first', () => {
    const memories = Array.from({ length: 10 }, (_, index) => memory(`2026-02-${String(index + 1).padStart(2, '0')}`, { photoCount: index + 1, isFavorite: index === 0 }));
    const recap = buildYearRecap({ ...empty, memories }, 2026, NOW);
    expect(recap.highlights).toHaveLength(6);
    // The first memory is the favourite, so it is in even with one picture.
    expect(recap.highlights[0].date).toBe('2026-02-01');
  });

  it('leaves out Only me memories and milestones', () => {
    const recap = buildYearRecap({ ...empty, memories: [memory('2026-05-05', { isPrivate: true }), memory('2026-05-06')], milestones: [milestone('p', '2026-05-07', { isPrivate: true })] }, 2026, NOW);
    expect(recap.memories.count).toBe(1);
    expect(recap.milestones).toEqual([]);
  });

  it('draws the year boundaries in the phone’s own time zone', () => {
    // 00:30 on 1 January and 23:30 on 31 December, local time.
    const input: RecapInput = {
      ...empty,
      notes: [
        { kind: 'note', sentByMe: true, at: at(2026, 1, 1, 0, 30) },
        { kind: 'note', sentByMe: false, at: at(2025, 12, 31, 23, 30) },
        { kind: 'pulse', sentByMe: false, at: at(2026, 12, 31, 23, 30) },
      ],
    };
    const recap = buildYearRecap(input, 2026, new Date(2027, 0, 5));
    expect(recap.notes).toEqual({ sent: 1, received: 0, total: 1 });
    expect(recap.hearts).toEqual({ sent: 0, received: 1, total: 1 });
    expect(buildYearRecap(input, 2025, new Date(2027, 0, 5)).notes).toEqual({ sent: 0, received: 1, total: 1 });
    expect(localDayOfIso(at(2026, 1, 1, 0, 30))).toBe('2026-01-01');
    expect(localDayOfIso('not a date')).toBeNull();
  });

  it('counts notes, hearts and questions without ever carrying their words', () => {
    const notes = [
      { kind: 'note', sentByMe: true, at: at(2026, 2, 1), body: 'I love you secretly' },
      { kind: 'good_morning', sentByMe: true, at: at(2026, 2, 2), body: 'Good morning my love' },
      { kind: 'voice', sentByMe: false, at: at(2026, 2, 3), body: 'Miss you' },
      { kind: 'pulse', sentByMe: true, at: at(2026, 2, 4) },
      { kind: 'pulse', sentByMe: false, at: at(2026, 2, 5) },
      // Still on its way: not an exchange yet.
      { kind: 'note', sentByMe: true, at: at(2026, 12, 24) },
    ] as unknown as RecapInput['notes'];
    const answers = [
      { gate: 'daily:2026-03-01', memberId: 'a' },
      { gate: 'daily:2026-03-01', memberId: 'b' },
      // Only one of them answered: not together.
      { gate: 'daily:2026-03-02', memberId: 'a' },
      // Another year, and not a daily gate.
      { gate: 'daily:2025-03-03', memberId: 'a' },
      { gate: 'daily:2025-03-03', memberId: 'b' },
      { gate: 'quiz:abc', memberId: 'a' },
      { gate: 'quiz:abc', memberId: 'b' },
    ];
    const recap = buildYearRecap({ ...empty, notes, answers }, 2026, NOW);
    expect(recap.notes).toEqual({ sent: 2, received: 1, total: 3 });
    expect(recap.hearts).toEqual({ sent: 1, received: 1, total: 2 });
    expect(recap.questionsTogether).toBe(1);
    const text = JSON.stringify(recap);
    for (const secret of ['secretly', 'Good morning my love', 'Miss you']) expect(text).not.toContain(secret);
  });

  it('counts days together up to the end of a past year, and not before the start', () => {
    const past = buildYearRecap({ ...empty, startDate: '2024-12-31', memories: [memory('2025-01-01')] }, 2025, NOW);
    expect(past.daysTogether).toEqual({ days: 365, endsOn: '2025-12-31', isNow: false });
    expect(buildYearRecap({ ...empty, startDate: '2026-06-01' }, 2025, NOW).daysTogether).toBeNull();
    expect(buildYearRecap(empty, 2026, NOW).daysTogether).toBeNull();
  });

  it('adds the couple’s own anniversary without it making a quiet year look busy', () => {
    const quiet = buildYearRecap({ ...empty, startDate: '2024-02-14' }, 2026, NOW);
    expect(quiet.milestones.map((item) => [item.title, item.years])).toEqual([['Anniversary', 2]]);
    expect(quiet.hasData).toBe(false);
    // Already kept as a milestone that day: shown once.
    const kept = buildYearRecap({ ...empty, startDate: '2024-02-14', milestones: [milestone('a', '2024-02-14', { kind: 'anniversary', repeatsYearly: true })] }, 2026, NOW);
    expect(kept.milestones).toHaveLength(1);
    expect(kept.milestones[0].id).toBe('a');
  });
});

describe('milestoneOccurrenceIn', () => {
  it('returns a one-off only in its own year', () => {
    expect(milestoneOccurrenceIn({ date: '2025-05-05', repeatsYearly: false }, 2025)).toEqual({ date: '2025-05-05', years: 0 });
    expect(milestoneOccurrenceIn({ date: '2025-05-05', repeatsYearly: false }, 2026)).toBeNull();
  });

  it('returns a yearly one from its first year on, with Feb 29 on Feb 28 in a common year', () => {
    expect(milestoneOccurrenceIn({ date: '2024-02-29', repeatsYearly: true }, 2025)).toEqual({ date: '2025-02-28', years: 1 });
    expect(milestoneOccurrenceIn({ date: '2024-02-29', repeatsYearly: true }, 2028)).toEqual({ date: '2028-02-29', years: 4 });
    expect(milestoneOccurrenceIn({ date: '2024-02-29', repeatsYearly: true }, 2023)).toBeNull();
    expect(milestoneOccurrenceIn({ date: 'nope', repeatsYearly: true }, 2026)).toBeNull();
  });
});

describe('recapYears', () => {
  it('lists the current year and each earlier year that has something, newest first', () => {
    const input: RecapInput = { ...empty, memories: [memory('2023-04-01'), memory('2025-04-01')], notes: [{ kind: 'note', sentByMe: true, at: at(2024, 6, 1) }] };
    expect(recapYears(input, NOW)).toEqual([2026, 2025, 2024, 2023]);
    expect(recapYears({ ...empty, memories: [memory('2023-04-01')] }, NOW)).toEqual([2026, 2023]);
  });

  it('is just the current year when there is no data', () => {
    expect(recapYears(empty, NOW)).toEqual([2026]);
  });
});
