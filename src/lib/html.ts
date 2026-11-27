/** Safe text and pictures for the HTML the app prints (the scrapbook, a printed letter). Pure. */

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

/** Text safe to place in HTML content or a quoted attribute. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"'`]/g, (char) => HTML_ESCAPES[char] ?? char);
}

/** Escaped text with its line breaks kept. */
export function paragraphs(text: string): string {
  return escapeHtml(text.trim()).replace(/\r?\n/g, '<br>');
}

const DATA_IMAGE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

/** The picture's data URI, or null for anything that isn't a plain base64 image (a URL, script, quote marks). */
export function safeImageSource(source: string | null | undefined): string | null {
  return source && DATA_IMAGE.test(source) ? source : null;
}
