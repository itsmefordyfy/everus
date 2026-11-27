/**
 * The little Markdown Evy may use in a chat reply: paragraphs, `**bold**`, and `- ` / `1. ` lists. Anything else stays
 * as plain text (no links, headings or code: a reply never carries a link the app would open). Pure.
 */

export type Span = { text: string; bold: boolean };
export type Block = { kind: 'paragraph'; spans: Span[] } | { kind: 'bullet'; spans: Span[] } | { kind: 'number'; marker: string; spans: Span[] };

/** `**bold**` runs; an unclosed `**` is kept as plain text. */
export function parseSpans(text: string): Span[] {
  const spans: Span[] = [];
  const pattern = /\*\*(.+?)\*\*/g;
  let last = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    if (match.index > last) spans.push({ text: text.slice(last, match.index), bold: false });
    spans.push({ text: match[1], bold: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) spans.push({ text: text.slice(last), bold: false });
  return spans.filter((span) => span.text !== '');
}

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBER = /^\s*(\d{1,2})[.)]\s+(.*)$/;

export function parseMarkdownLite(text: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: 'paragraph', spans: parseSpans(paragraph.join(' ')) });
    paragraph = [];
  };
  for (const rawLine of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.trim();
    const bullet = BULLET.exec(rawLine);
    const number = NUMBER.exec(rawLine);
    if (!line) flush();
    else if (bullet) {
      flush();
      blocks.push({ kind: 'bullet', spans: parseSpans(bullet[1].trim()) });
    } else if (number) {
      flush();
      blocks.push({ kind: 'number', marker: `${number[1]}.`, spans: parseSpans(number[2].trim()) });
    } else paragraph.push(line.replace(/^#{1,6}\s+/, ''));
  }
  flush();
  return blocks;
}

/** The reply as plain text (copy, share, a draft handed to a note): markers removed. */
export function plainText(text: string): string {
  return parseMarkdownLite(text)
    .map((block) => {
      const words = block.spans.map((span) => span.text).join('');
      return block.kind === 'bullet' ? `• ${words}` : block.kind === 'number' ? `${block.marker} ${words}` : words;
    })
    .join('\n');
}
