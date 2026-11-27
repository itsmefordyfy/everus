import { COUPLE_PROFILE_ID } from '@/db/schema';
import { writeRows } from '@/db/write';
import { useCoupleProfile } from '@/features/us';
import { isAllowed, usePlan, useRequirePlus } from '@/features/subscription';
import { track } from '@/lib/analytics';
import { kvGet } from '@/lib/kv';

import type { LampColourId } from '../lib/lamp-colours';
import type { LampRhythmId } from '../lib/lamp-rhythm';
import { appliedLampStyle, coupleLampStyle, LAMP_STYLE_KEY, type LampStyle } from '../lib/lamp-style';

/**
 * The couple's lamp style, shared by every lamp on the screen (the big one, the doorway's small one, the buzz and the torch):
 * the shared profile row's `lamp_colour` and `lamp_rhythm`, so either partner changing the look changes it on both phones (the
 * row syncs like the rest of the couple's profile). Before the row has one, this phone's older phone-only choice is shown.
 */
function useChosenLampStyle(): LampStyle {
  const profile = useCoupleProfile();
  return coupleLampStyle(profile.data, kvGet(LAMP_STYLE_KEY));
}

/** The style to draw and play: the saved one while the couple has Pro (or the plan is loading), else the default. */
export function useAppliedLampStyle(): LampStyle {
  const chosen = useChosenLampStyle();
  const plan = usePlan();
  return appliedLampStyle(chosen, isAllowed('lamp_styles', plan));
}

export type LampStyleControls = {
  /** What is saved (it stays when a plan lapses). */
  chosen: LampStyle;
  /** The style the lamp really draws now. */
  applied: LampStyle;
  /** Free (the plan known): the controls show a lock and a tap opens the paywall. */
  locked: boolean;
  /** Picks a colour for both of you, or opens the paywall on Free. Returns whether it was applied. */
  setColour: (colour: LampColourId) => boolean;
  setRhythm: (rhythm: LampRhythmId) => boolean;
};

/** Both parts are written together, so the row never holds half of an older phone-only choice. */
function save(next: LampStyle): void {
  void writeRows([{ table: 'couple_profile', row: { id: COUPLE_PROFILE_ID, lamp_colour: next.colour, lamp_rhythm: next.rhythm } }]).catch(() => {
    // The lamp keeps what it showed; the next change tries again.
  });
}

/** The style controls on the lamp screen. */
export function useLampStyleControls(): LampStyleControls {
  const chosen = useChosenLampStyle();
  const gate = useRequirePlus();
  const locked = gate.locked('lamp_styles');
  return {
    chosen,
    applied: appliedLampStyle(chosen, !locked),
    locked,
    setColour: (colour) =>
      gate.requirePlus('lamp_styles', () => {
        if (colour === chosen.colour) return;
        save({ ...chosen, colour });
        track('lamp_style_changed', { kind: 'colour' });
      }),
    setRhythm: (rhythm) =>
      gate.requirePlus('lamp_styles', () => {
        if (rhythm === chosen.rhythm) return;
        save({ ...chosen, rhythm });
        track('lamp_style_changed', { kind: 'rhythm' });
      }),
  };
}
