import { describe, expect, it } from '@jest/globals';

import { lampPalette, mixHex } from './lamp-look';

describe('mixHex', () => {
  it('moves a colour toward another by a share', () => {
    expect(mixHex('#000000', '#FFFFFF', 0)).toBe('#000000');
    expect(mixHex('#000000', '#FFFFFF', 1)).toBe('#FFFFFF');
    expect(mixHex('#713B4C', '#FFFFFF', 0.5)).toBe('#B89DA6');
  });

  it('reads short hex and keeps anything it cannot read as it was', () => {
    expect(mixHex('#000', '#FFF', 0.5)).toBe('#808080');
    expect(mixHex('rgba(1,2,3,0.5)', '#FFFFFF', 0.5)).toBe('rgba(1,2,3,0.5)');
  });
});

describe('lampPalette', () => {
  it('draws the unlit heart from the theme accent, light enough to read on dark glass, never black', () => {
    const rose = lampPalette({ primary: '#713B4C' });
    expect(rose.off.rim).toBe('#713B4C');
    expect(rose.off.body).not.toBe('#713B4C');
    expect(rose.off.body.toLowerCase()).not.toBe('#000000');
    // The same for a muted accent in dark mode.
    expect(lampPalette({ primary: '#D69AA9' }).off.body).toBe(mixHex('#D69AA9', '#FFFFFF', 0.55));
  });

  it('lights every touch red, whatever the accent, so a touch always reads as the same warm light', () => {
    for (const primary of ['#713B4C', '#2E5466', '#46604F']) {
      const p = lampPalette({ primary });
      expect(p.light.you.bottom).toBe('#E0203F');
      expect(p.light.them.bottom).toBe('#EC4B3A');
      expect(p.light.both.glow).toBe('#FF8A5C');
    }
  });
});
