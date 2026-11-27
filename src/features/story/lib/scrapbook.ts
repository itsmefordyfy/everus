import { Palette } from '@/constants/theme';
import { escapeHtml, paragraphs, safeImageSource } from '@/lib/html';

import type { MemorySummary } from './types';

/**
 * The printable scrapbook: an HTML document `expo-print` turns into a PDF. A print WebView has none of the app's
 * fonts, so headings ask for Playfair Display and fall back to Georgia (a serif every phone has), body text to the
 * system sans. Every word the couple wrote is escaped, and only `data:image/…;base64` pictures are let in, so nothing
 * in a caption can run or load anything.
 */

export type ScrapbookSelection =
  | { kind: 'all' }
  | { kind: 'favorites' }
  | { kind: 'album'; memoryIds: readonly string[] }
  | { kind: 'range'; from: string; to: string };

/** The memories a selection takes, oldest first (a scrapbook reads like a story). A range's ends may be given either way round. */
export function selectScrapbookMemories(memories: readonly MemorySummary[], selection: ScrapbookSelection): MemorySummary[] {
  let chosen: MemorySummary[];
  switch (selection.kind) {
    case 'all':
      chosen = [...memories];
      break;
    case 'favorites':
      chosen = memories.filter((memory) => memory.isFavorite);
      break;
    case 'album': {
      const ids = new Set(selection.memoryIds);
      chosen = memories.filter((memory) => ids.has(memory.id));
      break;
    }
    case 'range': {
      const [from, to] = selection.from <= selection.to ? [selection.from, selection.to] : [selection.to, selection.from];
      chosen = memories.filter((memory) => memory.happenedOn >= from && memory.happenedOn <= to);
      break;
    }
  }
  return chosen.sort((a, b) => a.happenedOn.localeCompare(b.happenedOn) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export type ScrapbookLayout = 'single' | 'two-up';
export type ScrapbookLayoutChoice = ScrapbookLayout | 'auto';

/** Up to this many memories get a page each by default; more go two to a page, so the file stays a sensible size. */
export const AUTO_SINGLE_MAX = 24;

export function chooseLayout(choice: ScrapbookLayoutChoice, count: number): ScrapbookLayout {
  if (choice !== 'auto') return choice;
  return count <= AUTO_SINGLE_MAX ? 'single' : 'two-up';
}

/** Pages the memories take, cover included. */
export function pageCount(layout: ScrapbookLayout, count: number): number {
  return 1 + (layout === 'single' ? count : Math.ceil(count / 2));
}

/** Pictures each memory gets: its cover large, plus up to two more on a page of its own. */
export function picturesPerMemory(layout: ScrapbookLayout): number {
  return layout === 'single' ? 3 : 1;
}

export type ScrapbookPage = {
  title: string;
  /** Already formatted ("14 February 2021"). */
  dateLabel: string;
  place: string | null;
  caption: string | null;
  /** `data:image/jpeg;base64,…`; anything else is dropped. */
  images: readonly string[];
};

export type ScrapbookCover = {
  /** "Our Story". */
  title: string;
  /** "Alex & Sam". */
  names: string | null;
  /** "Together since 14 February 2021". */
  since: string | null;
  /** "24 memories". */
  subtitle: string;
  image: string | null;
};

export { escapeHtml, safeImageSource };

const SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif";

/** Print colors: the brand's light palette (paper is always light). */
const INK = { page: Palette.ivory, text: Palette.ink, muted: Palette.inkSecondary, accent: Palette.burgundy, rule: Palette.divider, frame: Palette.white, wash: Palette.blush } as const;

const STYLE = `
@page { size: letter; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: ${INK.page}; color: ${INK.text}; font-family: ${SANS}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: 8.5in; height: 11in; padding: 0.7in 0.75in; page-break-after: always; break-after: page; overflow: hidden; display: flex; flex-direction: column; }
.page:last-child { page-break-after: auto; break-after: auto; }
.cover { justify-content: center; align-items: center; text-align: center; background: ${INK.wash}; }
.cover .mark { font-family: ${SERIF}; font-style: italic; color: ${INK.accent}; font-size: 15pt; letter-spacing: 0.04em; }
.cover h1 { font-family: ${SERIF}; font-weight: 600; font-size: 44pt; margin: 0.25in 0 0.1in; color: ${INK.text}; }
.cover .names { font-family: ${SERIF}; font-size: 22pt; margin: 0; }
.cover .since { font-family: ${SERIF}; font-style: italic; color: ${INK.muted}; font-size: 14pt; margin: 0.12in 0 0; }
.cover .count { color: ${INK.muted}; font-size: 10pt; letter-spacing: 0.12em; text-transform: uppercase; margin-top: 0.3in; }
.cover .photo { width: 5.2in; height: 4.2in; margin-top: 0.4in; }
.photo { background: ${INK.frame}; padding: 0.12in; box-shadow: 0 2px 10px rgba(52,48,57,0.12); }
.photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
.memory { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.memory .hero { flex: 1; min-height: 0; }
.memory .extras { display: flex; gap: 0.18in; height: 2.1in; margin-top: 0.18in; }
.memory .extras .photo { flex: 1; }
.memory .words { padding-top: 0.25in; }
.memory h2 { font-family: ${SERIF}; font-weight: 600; font-size: 26pt; margin: 0; line-height: 1.15; }
.memory .when { font-family: ${SERIF}; font-style: italic; color: ${INK.accent}; font-size: 13pt; margin: 0.06in 0 0; }
.memory .where { color: ${INK.muted}; font-size: 10pt; letter-spacing: 0.08em; text-transform: uppercase; margin: 0.04in 0 0; }
.memory .caption { font-size: 11.5pt; line-height: 1.55; margin: 0.14in 0 0; max-height: 2.4in; overflow: hidden; }
.memory.words-only { justify-content: center; }
.memory.words-only h2 { font-size: 34pt; }
.memory.words-only .caption { font-family: ${SERIF}; font-style: italic; font-size: 16pt; max-height: none; }
.two-up { gap: 0.35in; }
.two-up .memory .hero { flex: 1; }
.two-up .memory h2 { font-size: 18pt; }
.two-up .memory .when { font-size: 11pt; }
.two-up .memory .caption { font-size: 10pt; max-height: 0.9in; }
.two-up .memory .words { padding-top: 0.12in; }
.two-up .memory + .memory { border-top: 1px solid ${INK.rule}; padding-top: 0.3in; }
`;

function photoBlock(source: string, className: string): string {
  return `<div class="photo ${className}"><img src="${source}" alt=""></div>`;
}

function memoryBlock(page: ScrapbookPage, layout: ScrapbookLayout): string {
  const images = page.images.map(safeImageSource).filter((source): source is string => !!source);
  const words = [
    `<h2>${escapeHtml(page.title)}</h2>`,
    `<p class="when">${escapeHtml(page.dateLabel)}</p>`,
    page.place?.trim() ? `<p class="where">${escapeHtml(page.place.trim())}</p>` : '',
    page.caption?.trim() ? `<p class="caption">${paragraphs(page.caption)}</p>` : '',
  ].join('');
  if (images.length === 0) return `<section class="memory words-only"><div class="words">${words}</div></section>`;
  const [hero, ...rest] = images;
  const extras = layout === 'single' && rest.length > 0 ? `<div class="extras">${rest.slice(0, 2).map((source) => photoBlock(source, '')).join('')}</div>` : '';
  return `<section class="memory">${photoBlock(hero, 'hero')}${extras}<div class="words">${words}</div></section>`;
}

/** The whole document: a cover, then a page per memory (`single`) or two to a page (`two-up`). */
export function buildScrapbookHtml({ cover, pages, layout }: { cover: ScrapbookCover; pages: readonly ScrapbookPage[]; layout: ScrapbookLayout }): string {
  const coverImage = safeImageSource(cover.image);
  const coverPage = [
    '<div class="page cover">',
    '<p class="mark">EverUs</p>',
    `<h1>${escapeHtml(cover.title)}</h1>`,
    cover.names ? `<p class="names">${escapeHtml(cover.names)}</p>` : '',
    cover.since ? `<p class="since">${escapeHtml(cover.since)}</p>` : '',
    coverImage ? photoBlock(coverImage, '') : '',
    `<p class="count">${escapeHtml(cover.subtitle)}</p>`,
    '</div>',
  ].join('');

  const groups: ScrapbookPage[][] = layout === 'single' ? pages.map((page) => [page]) : Array.from({ length: Math.ceil(pages.length / 2) }, (_, index) => pages.slice(index * 2, index * 2 + 2));
  const body = groups.map((group) => `<div class="page${layout === 'two-up' ? ' two-up' : ''}">${group.map((page) => memoryBlock(page, layout)).join('')}</div>`).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(cover.title)}</title><style>${STYLE}</style></head><body>${coverPage}${body}</body></html>`;
}
