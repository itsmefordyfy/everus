import { Palette } from '@/constants/theme';
import { escapeHtml, safeImageSource } from '@/lib/html';

import { RECAP_STRINGS } from '../strings';
import type { YearRecap } from './year-recap';

/**
 * The printable Year in Love: HTML that `expo-print` turns into a PDF (a few Letter pages) or a one-page card. Same
 * rules as the scrapbook's pages (`features/story/lib/scrapbook.ts`): a print WebView has none of the app's fonts, so
 * headings ask for Playfair Display and fall back to Georgia; every word is escaped and only plain `data:image/…;base64`
 * pictures are let in. Pure: dates arrive formatted by the caller (`formatDay`), pictures as data URIs by highlight id.
 */

export type RecapPrintData = {
  recap: YearRecap;
  /** "Alex & Sam", or null. */
  names: string | null;
  /** `data:image/jpeg;base64,…` by memory id; a memory without one is shown without a picture. */
  photos: Readonly<Record<string, string>>;
  /** Formats a `YYYY-MM-DD` day for reading ("14 February 2026"). */
  formatDay: (day: string) => string;
};

/** The card's page, in points (4:5, a good shape for a story or a post); the PDF is US Letter like the scrapbook. */
export const CARD_PAGE = { width: 540, height: 675 } as const;
export const PDF_PAGE = { width: 612, height: 792 } as const;

const SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif";
const INK = { page: Palette.ivory, text: Palette.ink, muted: Palette.inkSecondary, accent: Palette.burgundy, rule: Palette.divider, frame: Palette.white, wash: Palette.blush } as const;

const BASE = `
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: ${INK.page}; color: ${INK.text}; font-family: ${SANS}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.mark { font-family: ${SERIF}; font-style: italic; color: ${INK.accent}; letter-spacing: 0.04em; }
.photo { background: ${INK.frame}; padding: 0.1in; box-shadow: 0 2px 10px rgba(52,48,57,0.12); }
.photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
h1, h2, h3 { font-family: ${SERIF}; font-weight: 600; margin: 0; }
.stats { display: flex; flex-wrap: wrap; gap: 0.16in; }
.stat { flex: 1 1 1.9in; background: ${INK.frame}; border-radius: 0.12in; padding: 0.16in 0.18in; box-shadow: 0 1px 8px rgba(52,48,57,0.08); }
.stat .n { font-family: ${SERIF}; font-size: 30pt; font-weight: 700; color: ${INK.accent}; line-height: 1; }
.stat .l { color: ${INK.muted}; font-size: 10pt; margin-top: 0.05in; }
.rule { border: 0; border-top: 1px solid ${INK.rule}; margin: 0.25in 0; }
`;

const PDF_STYLE = `
@page { size: letter; margin: 0; }
.page { width: 8.5in; height: 11in; padding: 0.75in; page-break-after: always; break-after: page; overflow: hidden; display: flex; flex-direction: column; }
.page:last-child { page-break-after: auto; break-after: auto; }
.cover { justify-content: center; align-items: center; text-align: center; background: ${INK.wash}; }
.cover .mark { font-size: 15pt; }
.cover .year { font-family: ${SERIF}; font-size: 84pt; font-weight: 600; margin: 0.15in 0 0; line-height: 1; }
.cover .names { font-family: ${SERIF}; font-size: 22pt; margin: 0.12in 0 0; }
.cover .headline { font-family: ${SERIF}; font-style: italic; color: ${INK.muted}; font-size: 16pt; margin: 0.18in 0 0; max-width: 5.5in; }
.cover .photo { width: 5.2in; height: 3.9in; margin-top: 0.4in; }
.page h2 { font-size: 26pt; margin-bottom: 0.2in; }
.page .lead { font-family: ${SERIF}; font-style: italic; color: ${INK.accent}; font-size: 14pt; margin: 0 0 0.12in; }
.page .line { font-size: 12pt; line-height: 1.6; margin: 0 0 0.1in; }
.grid { display: flex; flex-wrap: wrap; gap: 0.22in; }
.tile { width: 3.3in; }
.tile .photo { height: 2.6in; }
.tile h3 { font-size: 13pt; margin-top: 0.1in; }
.tile .when { font-family: ${SERIF}; font-style: italic; color: ${INK.accent}; font-size: 10.5pt; margin: 0.03in 0 0; }
.tile .where { color: ${INK.muted}; font-size: 9pt; letter-spacing: 0.08em; text-transform: uppercase; margin: 0.02in 0 0; }
.list { list-style: none; margin: 0; padding: 0; }
.list li { display: flex; justify-content: space-between; gap: 0.3in; padding: 0.1in 0; border-bottom: 1px solid ${INK.rule}; font-size: 12pt; }
.list .d { color: ${INK.muted}; white-space: nowrap; }
.closing { font-family: ${SERIF}; font-style: italic; font-size: 22pt; text-align: center; color: ${INK.accent}; margin-top: auto; padding-top: 0.4in; }
`;

const CARD_STYLE = `
@page { size: 7.5in 9.375in; margin: 0; }
.card { width: 7.5in; height: 9.375in; padding: 0.55in; display: flex; flex-direction: column; background: ${INK.wash}; overflow: hidden; text-align: center; }
.card .mark { font-size: 13pt; }
.card .year { font-family: ${SERIF}; font-size: 64pt; font-weight: 600; line-height: 1; margin-top: 0.1in; }
.card .names { font-family: ${SERIF}; font-size: 18pt; margin-top: 0.08in; }
.card .headline { font-family: ${SERIF}; font-style: italic; color: ${INK.muted}; font-size: 13pt; margin: 0.12in auto 0; max-width: 5.6in; }
.card .photos { display: flex; gap: 0.14in; margin-top: 0.28in; height: 3in; }
.card .photos .photo { flex: 1; min-width: 0; }
.card .photos.solo .photo { flex: none; width: 4.2in; margin: 0 auto; }
.card .stats { margin-top: 0.28in; gap: 0.12in; }
.card .stat { text-align: center; padding: 0.12in; }
.card .stat .n { font-size: 24pt; }
.card .stat .l { font-size: 8.5pt; }
.card .closing { margin-top: auto; padding-top: 0.2in; font-size: 16pt; }
`;

function photoFor(data: RecapPrintData, id: string): string | null {
  return safeImageSource(data.photos[id]);
}

function photoBlock(source: string): string {
  return `<div class="photo"><img src="${source}" alt=""></div>`;
}

function statBlock(value: number, label: string): string {
  return `<div class="stat"><div class="n">${escapeHtml(value.toLocaleString('en-US'))}</div><div class="l">${escapeHtml(label)}</div></div>`;
}

function documentOf(title: string, style: string, body: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title><style>${BASE}${style}</style></head><body>${body}</body></html>`;
}

/** A few Letter pages of the same story: a cover, the numbers, the moments to keep, the milestones and the closing line. */
export function buildRecapPdfHtml(data: RecapPrintData): string {
  const { recap } = data;
  const S = RECAP_STRINGS;
  const firstPhoto = recap.highlights.map((item) => photoFor(data, item.id)).find((source): source is string => !!source) ?? null;

  const cover = [
    '<div class="page cover">',
    '<p class="mark">EverUs</p>',
    `<div class="year">${recap.year}</div>`,
    data.names ? `<p class="names">${escapeHtml(data.names)}</p>` : '',
    `<p class="headline">${escapeHtml(recap.headline)}</p>`,
    firstPhoto ? photoBlock(firstPhoto) : '',
    '</div>',
  ].join('');

  const facts: string[] = [];
  if (recap.daysTogether) facts.push(recap.daysTogether.isNow ? S.together.soFar(recap.daysTogether.days) : S.together.byEnd(recap.daysTogether.days, recap.year));
  if (recap.memories.busiestMonth) facts.push(S.busiestMonth(recap.memories.busiestMonth.month, recap.memories.busiestMonth.count));
  if (recap.placeCount > 0) facts.push(`${S.places(recap.placeCount)}${recap.places.length > 0 ? `: ${recap.places.join(', ')}.` : '.'}`);
  if (recap.memories.first) facts.push(`${S.firstMemory}: ${recap.memories.first.title}, ${data.formatDay(recap.memories.first.date)}.`);
  if (recap.notes.total > 0) facts.push(S.closeness.notes(recap.notes.sent, recap.notes.received));
  if (recap.hearts.total > 0) facts.push(S.closeness.hearts(recap.hearts.sent, recap.hearts.received));
  if (recap.questionsTogether > 0) facts.push(S.closeness.questions(recap.questionsTogether));
  const numbers = [
    '<div class="page">',
    `<h2>${escapeHtml(S.pdf.page.numbers)}</h2>`,
    `<div class="stats">${recap.stats.map((stat) => statBlock(stat.value, stat.label)).join('')}</div>`,
    '<hr class="rule">',
    facts.map((fact) => `<p class="line">${escapeHtml(fact)}</p>`).join(''),
    '</div>',
  ].join('');

  const tiles = recap.highlights
    .map((item) => {
      const source = photoFor(data, item.id);
      return `<div class="tile">${source ? photoBlock(source) : ''}<h3>${escapeHtml(item.title)}</h3><p class="when">${escapeHtml(data.formatDay(item.date))}</p>${item.placeName ? `<p class="where">${escapeHtml(item.placeName)}</p>` : ''}</div>`;
    })
    .join('');
  const highlights = recap.highlights.length > 0 ? `<div class="page"><h2>${escapeHtml(S.highlights.title)}</h2><div class="grid">${tiles}</div></div>` : '';

  const milestoneRows = recap.milestones
    .map((item) => `<li><span>${escapeHtml(item.title)}${item.years > 0 ? ` · ${escapeHtml(item.years === 1 ? '1 year' : `${item.years} years`)}` : ''}</span><span class="d">${escapeHtml(data.formatDay(item.date))}</span></li>`)
    .join('');
  const ending = [
    '<div class="page">',
    recap.milestones.length > 0 ? `<h2>${escapeHtml(S.milestones.title)}</h2><ul class="list">${milestoneRows}</ul>` : '',
    `<p class="closing">${escapeHtml(recap.closing)}</p>`,
    '</div>',
  ].join('');

  return documentOf(S.title, PDF_STYLE, `${cover}${numbers}${highlights}${ending}`);
}

/** One page, 4:5: the year, the couple, up to three pictures, the three biggest numbers and the closing line. */
export function buildRecapCardHtml(data: RecapPrintData): string {
  const { recap } = data;
  const sources = recap.highlights.map((item) => photoFor(data, item.id)).filter((source): source is string => !!source).slice(0, 3);
  const photos = sources.length > 0 ? `<div class="photos${sources.length === 1 ? ' solo' : ''}">${sources.map(photoBlock).join('')}</div>` : '';
  const top = [...recap.stats].sort((a, b) => b.value - a.value).slice(0, 3);
  const body = [
    '<div class="card">',
    '<p class="mark">EverUs</p>',
    `<div class="year">${recap.year}</div>`,
    data.names ? `<p class="names">${escapeHtml(data.names)}</p>` : '',
    `<p class="headline">${escapeHtml(recap.headline)}</p>`,
    photos,
    top.length > 0 ? `<div class="stats">${top.map((stat) => statBlock(stat.value, stat.label)).join('')}</div>` : '',
    `<p class="closing">${escapeHtml(recap.closing)}</p>`,
    '</div>',
  ].join('');
  return documentOf(RECAP_STRINGS.title, CARD_STYLE, body);
}
