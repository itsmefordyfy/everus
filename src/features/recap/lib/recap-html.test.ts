import { describe, expect, it } from '@jest/globals';

import { buildRecapCardHtml, buildRecapPdfHtml, type RecapPrintData } from './recap-html';
import { buildYearRecap, type RecapMemory } from './year-recap';

const IMAGE = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const NOW = new Date(2026, 10, 25, 12);

const memory = (id: string, happenedOn: string, extra: Partial<RecapMemory> = {}): RecapMemory => ({
  id,
  title: `Memory ${id}`,
  happenedOn,
  placeName: null,
  isFavorite: false,
  isPrivate: false,
  photoCount: 1,
  videoCount: 0,
  createdAt: `${happenedOn}T12:00:00.000Z`,
  cover: { mediaId: `p${id}`, kind: 'photo', uri: null, thumbUri: null },
  ...extra,
});

function data(memories: RecapMemory[], extra: Partial<RecapPrintData> = {}): RecapPrintData {
  const recap = buildYearRecap({ startDate: '2024-02-14', memories, milestones: [], notes: [], answers: [] }, 2026, NOW);
  return { recap, names: 'Alex & Sam', photos: Object.fromEntries(memories.map((item) => [item.id, IMAGE])), formatDay: (day) => day, ...extra };
}

describe('recap print HTML', () => {
  const memories = [memory('a', '2026-01-02', { placeName: 'Naga' }), memory('b', '2026-02-03'), memory('c', '2026-03-04')];

  it('lays out the PDF pages with the couple and the year', () => {
    const html = buildRecapPdfHtml(data(memories));
    expect(html).toContain('Alex &amp; Sam');
    expect(html).toContain('In 2026 you made 3 memories together');
    expect(html.split('class="page').length - 1).toBe(4);
    expect(html).toContain('Memory a');
  });

  it('makes a one-page card sized 4:5', () => {
    const html = buildRecapCardHtml(data(memories));
    expect(html.split('class="card"').length - 1).toBe(1);
    expect(html).toContain('size: 7.5in 9.375in');
    expect(html).toContain('Here’s to 2027, together.');
  });

  it('escapes everything the couple wrote and lets only plain pictures in', () => {
    const evil = memory('x', '2026-05-05', { title: '<script>alert(1)</script>', placeName: '"><img src=x onerror=alert(1)>' });
    const html = buildRecapPdfHtml(data([evil], { names: '<b>Me</b>', photos: { x: 'https://example.com/a.jpg' } }));
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>Me</b>');
    expect(html).not.toContain('onerror=alert(1)>');
    expect(html).not.toContain('example.com');
  });

  it('still prints a year with nothing in it', () => {
    const html = buildRecapCardHtml(data([]));
    expect(html).toContain('Your 2026 together');
    expect(html).not.toContain('class="photos');
  });
});
