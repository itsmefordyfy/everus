import { LetterThemeColors, Palette } from '@/constants/theme';
import { escapeHtml, paragraphs, safeImageSource } from '@/lib/html';

import { themeTileSvg, type LetterThemeId } from './themes';

/**
 * A love letter as a printable page (owner, 2026-11-23: "those love letters can be printed using a printer"): an HTML
 * document `expo-print` sends to a printer or turns into a PDF. The letter sits on a sheet of paper centered on the
 * page, its theme printed on the sheet itself under the words, softened by a light wash (like the app). A print WebView has none
 * of the app's fonts, so it asks for Playfair Display and falls back to Georgia, and the system sans for the words.
 * Every word written is escaped, and only `data:image/…;base64` pictures are let in. Pure.
 */

export type PrintableLetter = {
  /** "Dear Francez," */
  salutation: string;
  body: string | null;
  /** "— Clifford" */
  signature: string;
  /** "November 23, 2026" */
  date: string;
  theme: LetterThemeId;
  /** The photo as a base64 data URI, when it's on this phone. */
  photo?: string | null;
  /** Shown for a voice note (it can't be printed): "Voice note". */
  voiceLabel?: string | null;
};

const SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif";
const INK = { text: Palette.ink, muted: Palette.inkSecondary, accent: Palette.burgundy, paper: Palette.white, page: Palette.ivory } as const;

/** The page's background: the theme's gradient under its repeating pattern, or the plain ivory page. */
export function themeBackgroundCss(theme: LetterThemeId): string {
  if (theme === 'plain') return `background: ${INK.paper};`;
  const colors = LetterThemeColors[theme];
  const tile = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(themeTileSvg(theme, colors))}")`;
  const gradient = `linear-gradient(170deg, ${colors.stops.join(', ')})`;
  // A white wash over the pattern (the app's 50%), so the dark ink reads on every theme, even the starry one.
  const wash = 'linear-gradient(rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0.5))';
  return `background-color: ${colors.stops[0]}; background-image: ${wash}, ${tile}, ${gradient}; background-repeat: no-repeat, repeat, no-repeat; background-size: 100% 100%, auto, 100% 100%;`;
}

export function buildLetterHtml(letter: PrintableLetter): string {
  const photo = safeImageSource(letter.photo);
  const parts = [
    `<p class="date">${escapeHtml(letter.date)}</p>`,
    `<h1>${escapeHtml(letter.salutation)}</h1>`,
    letter.body?.trim() ? `<p class="body">${paragraphs(letter.body)}</p>` : '',
    photo ? `<img class="photo" src="${photo}" alt="">` : '',
    letter.voiceLabel ? `<p class="voice">${escapeHtml(letter.voiceLabel)}</p>` : '',
    `<p class="signature">${escapeHtml(letter.signature)}</p>`,
  ].filter(Boolean);
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
@page { size: letter; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: 8.5in; height: 11in; padding: 0.75in; display: flex; align-items: center; justify-content: center; background: ${INK.page}; }
.sheet { width: 100%; max-height: 9.5in; overflow: hidden; ${themeBackgroundCss(letter.theme)} border-radius: 18px; padding: 0.7in 0.75in; position: relative; box-shadow: 0 10px 30px rgba(52, 48, 57, 0.18), 0 2px 6px rgba(52, 48, 57, 0.08); }
.date { font-family: ${SERIF}; font-style: italic; color: ${INK.muted}; font-size: 12pt; margin: 0 0 0.25in; }
h1 { font-family: ${SERIF}; font-weight: 600; font-size: 26pt; color: ${INK.text}; margin: 0 0 0.2in; }
.body { font-family: ${SANS}; font-size: 13pt; line-height: 1.6; color: ${INK.text}; margin: 0 0 0.2in; white-space: normal; }
.photo { display: block; max-width: 100%; max-height: 3.6in; margin: 0.1in auto 0.2in; border-radius: 14px; object-fit: cover; }
.voice { font-family: ${SANS}; font-size: 11pt; color: ${INK.muted}; margin: 0 0 0.2in; }
.signature { font-family: ${SERIF}; font-style: italic; font-size: 18pt; color: ${INK.accent}; text-align: right; margin: 0.15in 0 0; }
</style></head>
<body><div class="page"><div class="sheet">${parts.join('\n')}</div></div></body></html>`;
}
