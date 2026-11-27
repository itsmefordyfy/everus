import { DEFAULT_LAMP_COLOUR, isLampColourId, type LampColourId } from './lamp-colours';
import { DEFAULT_LAMP_RHYTHM, isLampRhythmId, type LampRhythmId } from './lamp-rhythm';

/**
 * The couple's lamp style as one phone keeps it (EverUs Pro `lamp_styles`, owner's list 2026-11-25): a bulb colour and a
 * heartbeat rhythm. Since 2026-11-25 it is the couple's: it lives on the shared profile row (`couple_profile.lamp_colour` and
 * `lamp_rhythm`) and syncs, so a change by either partner shows on both phones. A Free couple (a plan that lapsed) keeps the
 * saved choice but the lamp draws and plays the default. Pure.
 */

/** The key-value entry that held the choice before it was shared (read as a fallback only, never written now). */
export const LAMP_STYLE_KEY = 'lamp:style';

export type LampStyle = { colour: LampColourId; rhythm: LampRhythmId };

export const DEFAULT_LAMP_STYLE: LampStyle = { colour: DEFAULT_LAMP_COLOUR, rhythm: DEFAULT_LAMP_RHYTHM };

/** A saved style read safely: anything missing, unreadable or no longer known falls back to the default for that part. */
export function parseLampStyle(raw: string | null): LampStyle {
  if (!raw) return DEFAULT_LAMP_STYLE;
  try {
    const value = JSON.parse(raw) as { colour?: unknown; rhythm?: unknown } | null;
    return {
      colour: isLampColourId(value?.colour) ? value.colour : DEFAULT_LAMP_COLOUR,
      rhythm: isLampRhythmId(value?.rhythm) ? value.rhythm : DEFAULT_LAMP_RHYTHM,
    };
  } catch {
    return DEFAULT_LAMP_STYLE;
  }
}

/**
 * The couple's style: the shared profile row's colour and rhythm (either partner can set them, they sync), and where the row has
 * neither yet, this phone's older phone-only choice, so nobody loses the look they picked before it was shared. Pure.
 */
export function coupleLampStyle(row: { lamp_colour?: string | null; lamp_rhythm?: string | null } | null | undefined, legacyRaw: string | null): LampStyle {
  if (!row?.lamp_colour && !row?.lamp_rhythm) return parseLampStyle(legacyRaw);
  return parseLampStyle(JSON.stringify({ colour: row.lamp_colour, rhythm: row.lamp_rhythm }));
}

/** The style to draw: the saved one while Pro is allowed (or the plan is loading), else the default. */
export function appliedLampStyle(chosen: LampStyle, allowed: boolean): LampStyle {
  return allowed ? chosen : DEFAULT_LAMP_STYLE;
}
