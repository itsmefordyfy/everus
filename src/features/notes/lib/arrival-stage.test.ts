import { describe, expect, test } from '@jest/globals';

import { stageFor } from './arrival-stage';

describe('what a received card is drawn on', () => {
  test('dark glass with white ink, in light mode and in dark mode alike', () => {
    for (const scheme of ['light', 'dark'] as const) expect(stageFor({ scheme })).toMatchObject({ tint: 'dark', ink: 'light' });
  });

  test('no colour: the fallback where the blur can’t be drawn is a neutral near-black, see-through', () => {
    const match = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(stageFor({ scheme: 'light' }).fallback);
    expect(match).not.toBeNull();
    const [r, g, b, alpha] = (match ?? []).slice(1).map(Number);
    // Grey: the three channels are (nearly) equal, so it carries no hue; dark; and not opaque.
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(4);
    expect(Math.max(r, g, b)).toBeLessThan(64);
    expect(alpha).toBeGreaterThan(0);
    expect(alpha).toBeLessThan(1);
  });
});
