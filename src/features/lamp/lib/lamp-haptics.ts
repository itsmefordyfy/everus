import * as Haptics from 'expo-haptics';

import type { LampMood } from './lamp';
import { beatFor, type LampRhythmId } from './lamp-rhythm';

/**
 * The lamp's buzz in the hand: a repeating beat for as long as a mood lasts (a soft tick for your own touch, a heartbeat
 * when the partner touches theirs, a faster fuller one for both). Unlike the app's other haptics this one runs on Android
 * too: feeling the other person's touch is the whole point of the lamp. The partner's touch follows the rhythm this phone
 * chose (Pro; Steady otherwise, as the lamp always was). Returns a function that stops it.
 */
export function startLampHaptics(mood: LampMood, rhythm: LampRhythmId = 'steady'): () => void {
  return playBeat(beatFor(mood, rhythm), true);
}

/** One round of a rhythm's partner beat, to let the owner feel it when they pick it. */
export function previewRhythm(rhythm: LampRhythmId): void {
  playBeat(beatFor('them', rhythm), false);
}

function playBeat(beat: ReturnType<typeof beatFor>, repeat: boolean): () => void {
  if (!beat) return () => {};
  const timers: ReturnType<typeof setTimeout>[] = [];
  const play = () => {
    for (const tap of beat.taps) {
      timers.push(setTimeout(() => Haptics.impactAsync(tap.strong ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {}), tap.at));
    }
  };
  play();
  const loop = repeat ? setInterval(play, beat.everyMs) : null;
  return () => {
    if (loop) clearInterval(loop);
    timers.forEach(clearTimeout);
  };
}
