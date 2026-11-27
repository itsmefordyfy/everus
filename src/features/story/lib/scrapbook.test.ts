import { describe, expect, test } from '@jest/globals';

import { buildScrapbookHtml, chooseLayout, escapeHtml, pageCount, safeImageSource, selectScrapbookMemories, type ScrapbookCover, type ScrapbookPage } from './scrapbook';
import { summary } from './test-data';

const IMAGE = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const cover: ScrapbookCover = { title: 'Our Story', names: 'Alex & Sam', since: 'Together since 14 February 2021', subtitle: '2 memories', image: IMAGE };
const page = (extra: Partial<ScrapbookPage> = {}): ScrapbookPage => ({ title: 'Beach day', dateLabel: '12 July 2025', place: 'La Union', caption: 'Sunset', images: [IMAGE], ...extra });

const pagesIn = (html: string) => html.split('class="page').length - 1;

describe('selectScrapbookMemories', () => {
  const memories = [summary('c', '2026-03-01', { isFavorite: true }), summary('a', '2024-01-01'), summary('b', '2025-06-15', { isFavorite: true })];

  test('all, oldest first', () => {
    expect(selectScrapbookMemories(memories, { kind: 'all' }).map((memory) => memory.id)).toEqual(['a', 'b', 'c']);
  });

  test('favorites and an album', () => {
    expect(selectScrapbookMemories(memories, { kind: 'favorites' }).map((memory) => memory.id)).toEqual(['b', 'c']);
    expect(selectScrapbookMemories(memories, { kind: 'album', memoryIds: ['c', 'a', 'gone'] }).map((memory) => memory.id)).toEqual(['a', 'c']);
  });

  test('a date range includes both ends, given either way round', () => {
    expect(selectScrapbookMemories(memories, { kind: 'range', from: '2025-06-15', to: '2026-03-01' }).map((memory) => memory.id)).toEqual(['b', 'c']);
    expect(selectScrapbookMemories(memories, { kind: 'range', from: '2026-03-01', to: '2025-06-15' }).map((memory) => memory.id)).toEqual(['b', 'c']);
  });
});

describe('layout', () => {
  test('auto gives a page each to a small book and two to a page to a big one', () => {
    expect(chooseLayout('auto', 24)).toBe('single');
    expect(chooseLayout('auto', 25)).toBe('two-up');
    expect(chooseLayout('single', 200)).toBe('single');
    expect(chooseLayout('two-up', 1)).toBe('two-up');
  });

  test('counts pages with the cover', () => {
    expect(pageCount('single', 5)).toBe(6);
    expect(pageCount('two-up', 5)).toBe(4);
    expect(pageCount('two-up', 0)).toBe(1);
  });

  test('the document has a cover, then a page per memory or two to a page', () => {
    const pages = [page(), page(), page()];
    expect(pagesIn(buildScrapbookHtml({ cover, pages, layout: 'single' }))).toBe(4);
    expect(pagesIn(buildScrapbookHtml({ cover, pages, layout: 'two-up' }))).toBe(3);
  });
});

describe('escaping the couple’s words', () => {
  test('escapes HTML characters', () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe('&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
  });

  test('no title, caption, place or name can inject markup', () => {
    const attack = '<script>alert(1)</script><img src=x onerror=alert(2)>';
    const html = buildScrapbookHtml({
      cover: { ...cover, title: attack, names: attack, since: attack, subtitle: attack },
      pages: [page({ title: attack, caption: `${attack}\nline two`, place: attack, dateLabel: attack })],
      layout: 'single',
    });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('onerror=alert(2)>');
    expect(html).toContain('&lt;script&gt;');
    // Line breaks in a caption survive as <br>, after escaping.
    expect(html).toContain('&lt;/script&gt;&lt;img src=x onerror=alert(2)&gt;<br>line two');
  });

  test('only base64 image data gets into an img', () => {
    expect(safeImageSource(IMAGE)).toBe(IMAGE);
    expect(safeImageSource('https://example.com/a.jpg')).toBeNull();
    expect(safeImageSource('data:image/jpeg;base64,AAAA" onload="alert(1)')).toBeNull();
    expect(safeImageSource('javascript:alert(1)')).toBeNull();
    expect(safeImageSource('data:text/html;base64,PHNjcmlwdD4=')).toBeNull();
    const html = buildScrapbookHtml({ cover: { ...cover, image: 'javascript:alert(1)' }, pages: [page({ images: ['https://evil.example/x.jpg', IMAGE] })], layout: 'single' });
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('evil.example');
    expect(html).toContain(IMAGE);
  });

  test('a memory without pictures gets a words-only page', () => {
    const html = buildScrapbookHtml({ cover, pages: [page({ images: [] })], layout: 'single' });
    expect(html).toContain('memory words-only');
  });

  test('a single page carries up to two extra pictures; two-up only the cover picture', () => {
    const many = page({ images: [IMAGE, IMAGE, IMAGE, IMAGE] });
    const count = (html: string) => html.split('<img').length - 1;
    // The cover picture is one img.
    expect(count(buildScrapbookHtml({ cover, pages: [many], layout: 'single' }))).toBe(1 + 3);
    expect(count(buildScrapbookHtml({ cover, pages: [many], layout: 'two-up' }))).toBe(1 + 1);
  });

  test('uses serif fallbacks, since the print view has no app fonts', () => {
    expect(buildScrapbookHtml({ cover, pages: [], layout: 'single' })).toContain("'Playfair Display', Georgia");
  });
});
