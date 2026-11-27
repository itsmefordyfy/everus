import * as Haptics from 'expo-haptics';

/**
 * Light tap feedback for a meaningful action (the brief: haptics for meaningful interactions only: a primary button, a
 * switch, a removal), never for every chip or scroll. iOS only, where it feels native; a no-op elsewhere.
 */
export function tapFeedback(): void {
  if (process.env.EXPO_OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** A success buzz for a moment worth marking (a memory saved, answers revealed). iOS only, like tapFeedback. */
export function successFeedback(): void {
  if (process.env.EXPO_OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** The beats of one heartbeat ("lub-dub"), in milliseconds from its start, and how long a whole beat lasts. */
export const HEARTBEAT_TAPS_MS = [0, 220] as const;
export const HEARTBEAT_MS = 1800;

/**
 * A heartbeat in the hand: two soft taps, then a pause, `beats` times (a partner's thinking-of-you). iOS only, like the others.
 * Returns a function that stops any taps still to come (call it when the card closes).
 */
export function heartbeatFeedback(beats = 3): () => void {
  if (process.env.EXPO_OS !== 'ios') return () => {};
  const timers: ReturnType<typeof setTimeout>[] = [];
  for (let beat = 0; beat < beats; beat += 1) {
    HEARTBEAT_TAPS_MS.forEach((offset, index) => {
      timers.push(setTimeout(() => Haptics.impactAsync(index === 0 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {}), beat * HEARTBEAT_MS + offset));
    });
  }
  return () => timers.forEach(clearTimeout);
}
