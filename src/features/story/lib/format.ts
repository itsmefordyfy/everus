/** A video's length as "0:23" or "1:02:05"; empty when unknown. */
export function formatDuration(ms: number | null | undefined): string {
  if (!ms || ms < 0) return '';
  const total = Math.round(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

/**
 * The width ÷ height a picture is shown at: its own shape, kept between `min` (tall) and `max` (wide) so a panorama or
 * a screenshot doesn't make a card a sliver or a tower; `fallback` when the size isn't known.
 */
export function pictureAspect(width: number | null | undefined, height: number | null | undefined, { min = 0.8, max = 1.6, fallback = 4 / 3 } = {}): number {
  if (!width || !height) return fallback;
  return Math.min(max, Math.max(min, width / height));
}
