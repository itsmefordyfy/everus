import { describe, expect, test } from '@jest/globals';

import {
  appliedEnvelope,
  contrastRatio,
  DEFAULT_ENVELOPE,
  ENVELOPE_MAX_LENGTH,
  envelopeParts,
  isDefaultEnvelope,
  PAPERS,
  PAPER_IDS,
  parseEnvelope,
  SEALS,
  SEAL_IDS,
  storedEnvelope,
  suggestMonograms,
  typedMonogram,
  validMonogram,
  type EnvelopeStyle,
} from './envelope-style';

describe('parseEnvelope', () => {
  test('reads a valid style', () => {
    expect(parseEnvelope('{"v":1,"seal":"ruby","mono":"AL","paper":"linen"}')).toEqual({ seal: 'ruby', monogram: 'AL', paper: 'linen' });
  });

  test('a part that is left out is the default', () => {
    expect(parseEnvelope('{"v":1,"paper":"kraft"}')).toEqual({ seal: 'rose', monogram: null, paper: 'kraft' });
    expect(parseEnvelope('{"v":1}')).toEqual(DEFAULT_ENVELOPE);
  });

  test('an unknown seal or paper falls back for that part only', () => {
    expect(parseEnvelope('{"v":1,"seal":"neon","mono":"A","paper":"linen"}')).toEqual({ seal: 'rose', monogram: 'A', paper: 'linen' });
    expect(parseEnvelope('{"v":1,"seal":"gold","paper":"gold-leaf"}')).toEqual({ seal: 'gold', monogram: null, paper: 'classic' });
  });

  test('nothing, the wrong type, bad JSON or an unknown version is the default look', () => {
    for (const raw of [null, undefined, '', 5, {}, [], 'ruby', '{', '[]', 'null', '"ruby"', '{"seal":"ruby"}', '{"v":2,"seal":"ruby"}', '{"v":"1","seal":"ruby"}']) {
      expect(parseEnvelope(raw)).toEqual(DEFAULT_ENVELOPE);
    }
  });

  test('a value that is too long is ignored whole', () => {
    const long = `{"v":1,"seal":"ruby","extra":"${'x'.repeat(ENVELOPE_MAX_LENGTH)}"}`;
    expect(long.length).toBeGreaterThan(ENVELOPE_MAX_LENGTH);
    expect(parseEnvelope(long)).toEqual(DEFAULT_ENVELOPE);
  });

  test('keys it does not know are ignored', () => {
    expect(parseEnvelope('{"v":1,"seal":"mint","glitter":true}')).toEqual({ seal: 'mint', monogram: null, paper: 'classic' });
  });
});

describe('monograms', () => {
  test('one or two letters, uppercased', () => {
    expect(validMonogram('a')).toBe('A');
    expect(validMonogram('al')).toBe('AL');
    expect(validMonogram(' é ')).toBe('É');
  });

  test('anything else is rejected, never trimmed to fit', () => {
    for (const value of ['', ' ', 'ABC', 'A1', '1', 'A B', '❤', '<b>', 'A-', null, 3, undefined, {}]) expect(validMonogram(value)).toBeNull();
  });

  test('a stored monogram that is not valid shows the heart', () => {
    expect(parseEnvelope('{"v":1,"mono":"ABC"}').monogram).toBeNull();
    expect(parseEnvelope('{"v":1,"mono":"<script>"}').monogram).toBeNull();
    expect(parseEnvelope('{"v":1,"mono":7}').monogram).toBeNull();
  });

  test('typing keeps capital letters only, at most two', () => {
    expect(typedMonogram('alex')).toBe('AL');
    expect(typedMonogram('a1l')).toBe('AL');
    expect(typedMonogram('❤ 7')).toBe('');
    expect(typedMonogram('')).toBe('');
    expect(typedMonogram('z')).toBe('Z');
  });

  test('suggestions come from the two names', () => {
    expect(suggestMonograms('Alex', 'Lee')).toEqual(['A', 'AL']);
    expect(suggestMonograms('  mia', '')).toEqual(['M']);
    expect(suggestMonograms('', 'Lee')).toEqual([]);
    expect(suggestMonograms('🙂 Noa', '7 Sam')).toEqual(['N', 'NS']);
  });
});

describe('storing a style', () => {
  test('the default look stores nothing, so nothing new is ever sent for it', () => {
    expect(storedEnvelope(DEFAULT_ENVELOPE)).toBeNull();
    expect(storedEnvelope({ seal: 'rose', monogram: 'ABC', paper: 'classic' })).toBeNull();
    expect(isDefaultEnvelope(DEFAULT_ENVELOPE)).toBe(true);
  });

  test('stores only the parts that differ, compactly, and reads them back', () => {
    expect(storedEnvelope({ seal: 'ruby', monogram: null, paper: 'classic' })).toBe('{"v":1,"seal":"ruby"}');
    expect(storedEnvelope({ seal: 'rose', monogram: 'al', paper: 'classic' })).toBe('{"v":1,"mono":"AL"}');
    for (const seal of SEAL_IDS) {
      for (const paper of PAPER_IDS) {
        const style: EnvelopeStyle = { seal, monogram: 'AL', paper };
        const text = storedEnvelope(style);
        expect(text).not.toBeNull();
        expect(text!.length).toBeLessThan(ENVELOPE_MAX_LENGTH);
        expect(parseEnvelope(text)).toEqual(style);
      }
    }
  });

  test('a lapsed or missing Pro plan applies the default look but the choice itself is unchanged', () => {
    const chosen: EnvelopeStyle = { seal: 'gold', monogram: 'A', paper: 'kraft' };
    expect(appliedEnvelope(chosen, false)).toEqual(DEFAULT_ENVELOPE);
    expect(appliedEnvelope(chosen, true)).toBe(chosen);
    expect(chosen).toEqual({ seal: 'gold', monogram: 'A', paper: 'kraft' });
  });

  test('the analytics parts say which were styled and nothing else', () => {
    expect(envelopeParts({ seal: 'gold', monogram: 'A', paper: 'classic' })).toEqual({ seal: true, monogram: true, paper: false });
    expect(envelopeParts(DEFAULT_ENVELOPE)).toEqual({ seal: false, monogram: false, paper: false });
  });
});

describe('the seal and paper palette', () => {
  test('the contrast check is the WCAG one', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    // Order doesn't matter.
    expect(contrastRatio('#336699', '#FFFFFF')).toBeCloseTo(contrastRatio('#FFFFFF', '#336699'), 10);
  });

  test('every seal colour carries its letters at 4.5:1 or more', () => {
    for (const id of SEAL_IDS) {
      const colour = SEALS[id];
      if (colour) expect({ id, ratio: contrastRatio(colour.fill, colour.ink) >= 4.5 }).toEqual({ id, ratio: true });
    }
  });

  test('every paper keeps "From <name>" readable on its pocket at 4.5:1 or more', () => {
    for (const id of PAPER_IDS) {
      const paper = PAPERS[id];
      if (paper) expect({ id, ratio: contrastRatio(paper.pocket, paper.ink) >= 4.5 }).toEqual({ id, ratio: true });
    }
  });

  test('the defaults are drawn from the theme and the rest are all real colours', () => {
    expect(SEALS.rose).toBeNull();
    expect(PAPERS.classic).toBeNull();
    const hex = /^#[0-9A-F]{6}$/i;
    for (const id of SEAL_IDS) if (SEALS[id]) expect([SEALS[id]!.fill, SEALS[id]!.ink].every((c) => hex.test(c))).toBe(true);
    for (const id of PAPER_IDS) if (PAPERS[id]) expect(Object.values(PAPERS[id]!).filter((v) => v.startsWith('#')).every((c) => hex.test(c))).toBe(true);
  });

  test('there are the seven seals and five papers the design names', () => {
    expect(SEAL_IDS).toHaveLength(7);
    expect(PAPER_IDS).toHaveLength(5);
  });
});
