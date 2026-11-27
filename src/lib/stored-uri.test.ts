import { describe, expect, test } from '@jest/globals';

import { isStored, resolveStored, toStored } from './stored-uri';

const DOCS = 'file:///var/mobile/Containers/Data/Application/ABC/Documents/';
const LATER = 'file:///var/mobile/Containers/Data/Application/XYZ/Documents/';

describe('stored uri', () => {
  test('a kept file is stored relative to Documents and resolves in a moved container', () => {
    const stored = toStored(`${DOCS}memories/a.jpg`, DOCS);
    expect(stored).toBe('documents://memories/a.jpg');
    expect(isStored(stored)).toBe(true);
    expect(resolveStored(stored, LATER)).toBe(`${LATER}memories/a.jpg`);
  });

  test('other values pass through', () => {
    expect(toStored('https://example.com/a.jpg', DOCS)).toBe('https://example.com/a.jpg');
    expect(resolveStored('https://example.com/a.jpg', DOCS)).toBe('https://example.com/a.jpg');
    expect(resolveStored(null, DOCS)).toBeNull();
    expect(resolveStored('documents://x.jpg', 'file:///docs')).toBe('file:///docs/x.jpg');
  });
});
