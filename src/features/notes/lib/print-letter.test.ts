import { describe, expect, test } from '@jest/globals';

import { buildLetterHtml, themeBackgroundCss } from './print-letter';

const base = { salutation: 'Dear Francez,', body: 'Hey', signature: '— Clifford', date: 'November 23, 2026', theme: 'plain' as const };

describe('buildLetterHtml', () => {
  test('the letter’s words, in order, on a letter-size page', () => {
    const html = buildLetterHtml(base);
    expect(html).toContain('@page { size: letter; margin: 0; }');
    const at = (text: string) => html.indexOf(text);
    expect(at('November 23, 2026')).toBeLessThan(at('Dear Francez,'));
    expect(at('Dear Francez,')).toBeLessThan(at('Hey'));
    expect(at('Hey')).toBeLessThan(at('— Clifford'));
  });

  test('everything typed is escaped, line breaks kept', () => {
    const html = buildLetterHtml({ ...base, salutation: 'Dear <b>you</b>,', body: '<script>alert(1)</script>\nsecond "line"', signature: "— O'Neil" });
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;<br>second &quot;line&quot;');
    expect(html).toContain('Dear &lt;b&gt;you&lt;/b&gt;,');
    expect(html).toContain('— O&#39;Neil');
  });

  test('only a base64 picture is let in; a voice note gets its line', () => {
    expect(buildLetterHtml({ ...base, photo: 'data:image/jpeg;base64,AAAA' })).toContain('<img class="photo" src="data:image/jpeg;base64,AAAA"');
    expect(buildLetterHtml({ ...base, photo: 'https://example.com/x.jpg' })).not.toContain('<img');
    expect(buildLetterHtml({ ...base, photo: 'data:image/jpeg;base64,AA" onerror="x' })).not.toContain('<img');
    expect(buildLetterHtml({ ...base, body: null, voiceLabel: 'With a voice note' })).toContain('<p class="voice">With a voice note</p>');
  });

  test('a theme prints as its gradient under its pattern; plain is the ivory page', () => {
    expect(themeBackgroundCss('plain')).toMatch(/^background: #/);
    const hearts = themeBackgroundCss('hearts');
    expect(hearts).toContain('linear-gradient(170deg');
    expect(hearts).toContain('url("data:image/svg+xml;charset=utf-8,%3Csvg');
    expect(buildLetterHtml({ ...base, theme: 'starry' })).toContain('linear-gradient(170deg, #1E2242');
  });
});
