/**
 * What a received card is drawn on (owner, 2026-11-24: "transparent and blur", then "no color", then "dark semi blur"): dark frosted
 * glass over the app with no hue of its own, the same in light and dark mode, so the white words and the effects always read on it.
 * (It briefly carried a rose tint, a letter's stationery colours, and light glass; all gone: a letter's stationery shows on its
 * paper.) Pure.
 */

export type StageLook = {
  /** The blur's tone. */
  tint: 'light' | 'dark';
  /** The ink on it. */
  ink: 'dark' | 'light';
  /** Where the blur can't be drawn (Android's separate window, a build without it): the same dark tone, see-through, no colour. */
  fallback: string;
};

const DARK: StageLook = { tint: 'dark', ink: 'light', fallback: 'rgba(14, 12, 16, 0.68)' };

/** The look is dark in both modes; `scheme` is kept so a light look can come back without changing callers. */
export function stageFor(_input: { scheme: 'light' | 'dark' }): StageLook {
  return DARK;
}
