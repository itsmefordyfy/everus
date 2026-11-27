import { describe, expect, test } from '@jest/globals';

import { parseMarkdownLite, parseSpans, plainText } from './markdown-lite';

describe('markdown-lite', () => {
  test('bold runs, and an unclosed marker stays text', () => {
    expect(parseSpans('Say **thank you** today')).toEqual([
      { text: 'Say ', bold: false },
      { text: 'thank you', bold: true },
      { text: ' today', bold: false },
    ]);
    expect(parseSpans('a ** b')).toEqual([{ text: 'a ** b', bold: false }]);
  });

  test('paragraphs, bullets and numbered lists; headings read as text', () => {
    const blocks = parseMarkdownLite('## Ideas\nTry this:\n\n- **Walk** after dinner\n* Cook together\n1. Ask\n2) Listen');
    expect(blocks.map((block) => block.kind)).toEqual(['paragraph', 'bullet', 'bullet', 'number', 'number']);
    expect(blocks[0]).toEqual({ kind: 'paragraph', spans: [{ text: 'Ideas Try this:', bold: false }] });
    expect(blocks[3]).toMatchObject({ kind: 'number', marker: '1.' });
  });

  test('plain text for copy and share', () => {
    expect(plainText('Hi **you**\n- one\n2. two')).toBe('Hi you\n• one\n2. two');
  });
});
