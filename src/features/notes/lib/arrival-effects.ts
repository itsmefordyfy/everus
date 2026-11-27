import { isLetterTheme, type LetterThemeId } from './themes';

/**
 * The little effect that plays over a letter when it is opened (owner, 2026-11-24: "add an effect like love or something
 * romantic, or depends on the note"): glyphs that fall softly from the top of the screen. Chosen by the stationery first (Christmas snows,
 * Halloween has pumpkins, Valentine's floats hearts), then by the kind of note (good night: stars; good morning: sun and
 * sparkles), and hearts for everything else. Pure.
 */

export type ArrivalEffect = {
  /** Fall from the top of the screen, one trip each (owner, 2026-11-24: "the animations should start from the top"). */
  glyphs: readonly string[];
};

const HEARTS: ArrivalEffect = { glyphs: ['❤️', '💗', '💕', '🤍'] };
const STARS: ArrivalEffect = { glyphs: ['✨', '⭐', '🌙', '✨'] };
const SUN: ArrivalEffect = { glyphs: ['☀️', '✨', '🌼', '✨'] };

const BY_THEME: Record<Exclude<LetterThemeId, 'plain'>, ArrivalEffect> = {
  hearts: HEARTS,
  roses: { glyphs: ['🌹', '🌸', '💗', '🌸'] },
  sky: { glyphs: ['☁️', '✨', '🕊️', '☁️'] },
  starry: STARS,
  moonlight: STARS,
  sunset: { glyphs: ['✨', '🧡', '🌅', '✨'] },
  kraft: { glyphs: ['💌', '✨', '🤎', '💌'] },
  lavender: { glyphs: ['🌸', '💜', '✨', '🌸'] },
  ocean: { glyphs: ['🫧', '🐚', '💙', '🫧'] },
  garden: { glyphs: ['🍃', '🌿', '🌼', '🍃'] },
  confetti: { glyphs: ['🎉', '🎊', '✨', '💖'] },
  christmas: { glyphs: ['❄️', '✨', '🎄', '❄️'] },
  valentines: { glyphs: ['❤️', '💘', '💌', '💕'] },
  anniversary: { glyphs: ['💞', '✨', '🥂', '❤️'] },
  halloween: { glyphs: ['🎃', '🦇', '👻', '✨'] },
  birthday: { glyphs: ['🎈', '🎉', '🎂', '✨'] },
  newyear: { glyphs: ['🎆', '✨', '🥂', '⭐'] },
  easter: { glyphs: ['🐣', '🌷', '🥚', '🌸'] },
  thanksgiving: { glyphs: ['🍂', '🍁', '🧡', '🍂'] },
};

export function effectFor(input: { kind: string; theme: string | null | undefined }): ArrivalEffect {
  if (isLetterTheme(input.theme) && input.theme !== 'plain') return BY_THEME[input.theme];
  if (input.kind === 'good_night') return STARS;
  if (input.kind === 'good_morning') return SUN;
  return HEARTS;
}

/** A pulse lets hearts fall; a reaction lets the emoji itself fall. */
export const PULSE_EFFECT: ArrivalEffect = HEARTS;
export const reactionEffect = (emoji: string): ArrivalEffect => ({ glyphs: [emoji, emoji, emoji, '✨'] });
