export type ClockParts = { hours: number; minutes: number; seconds: number };

/**
 * The time already lived today (since the phone's local midnight), the part of "together" the whole days don't count:
 * the counter shows "1,204 days and 14:05:09". A day that starts or ends a daylight-saving change still reads from the
 * clock on the wall, which is what people expect to see.
 */
export function clockParts(now: Date): ClockParts {
  return { hours: now.getHours(), minutes: now.getMinutes(), seconds: now.getSeconds() };
}

const two = (value: number) => String(value).padStart(2, '0');

/** `HH:MM:SS`, always two digits each, so the tabular figures never shift. */
export function formatClock({ hours, minutes, seconds }: ClockParts): string {
  return `${two(hours)}:${two(minutes)}:${two(seconds)}`;
}

/** Milliseconds to the next whole second, so the ticker changes with the phone's own clock, not a second behind it. */
export function msToNextSecond(now: Date): number {
  return 1000 - now.getMilliseconds();
}
