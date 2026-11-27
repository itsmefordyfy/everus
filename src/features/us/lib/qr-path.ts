import QRCode from 'qrcode';

/** Light squares around the code, as the QR standard asks, so scanners find its edges. */
export const QUIET_ZONE = 4;

/**
 * A QR code as one SVG path of its dark squares, in a square of `size` units (quiet zone included). Error correction
 * M: a smudged or glare-hit screen still scans. (Pawfetti's Family Sharing QR.)
 */
export function qrPath(value: string): { path: string; size: number } {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: 'M' });
  const parts: string[] = [];
  for (let y = 0; y < modules.size; y += 1) {
    for (let x = 0; x < modules.size; x += 1) {
      if (modules.data[y * modules.size + x]) parts.push(`M${x + QUIET_ZONE} ${y + QUIET_ZONE}h1v1h-1z`);
    }
  }
  return { path: parts.join(''), size: modules.size + QUIET_ZONE * 2 };
}

/** "9:41" for a countdown in whole seconds (never negative). */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** "2 min ago" style for the sync line, from two ISO times. */
export function agoParts(then: string, now: Date): { unit: 'now' | 'minutes' | 'hours' | 'days'; value: number } {
  const ms = now.getTime() - Date.parse(then);
  if (!Number.isFinite(ms) || ms < 60_000) return { unit: 'now', value: 0 };
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return { unit: 'minutes', value: minutes };
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return { unit: 'hours', value: hours };
  return { unit: 'days', value: Math.floor(hours / 24) };
}
