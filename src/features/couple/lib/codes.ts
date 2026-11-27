/**
 * What the Connect QR holds: `everus:///link?invite=<64 hex>`, a link that opens EverUs' connect screen
 * with the code (32 random bytes made by the server, which keeps only their SHA-256; valid 10 minutes,
 * single use). The scanner also accepts the bare 64-hex code and an https link of the same shape, so a
 * web link can be added later without another app release. Pure.
 */

const CODE = /^[0-9a-f]{64}$/i;

export const isInviteCode = (value: string) => CODE.test(value);

export function buildInviteUrl(code: string): string {
  const clean = code.trim().toLowerCase();
  if (!isInviteCode(clean)) throw new Error('Not an invite code');
  return `everus:///link?invite=${clean}`;
}

/** The code in a scanned QR or a pasted link; null for anything that isn't an EverUs invite. */
export function parseInviteCode(input: string): string | null {
  const value = input.trim();
  if (isInviteCode(value)) return value.toLowerCase();
  // everus:///link, everus://link (some scanners drop a slash), or https://<host>/link.
  const match = /^(?:everus:\/{1,3}|https:\/\/[a-z0-9.-]+\/)link\/?\?(.*)$/i.exec(value);
  if (!match) return null;
  for (const pair of match[1].split('&')) {
    const [key, code] = pair.split('=');
    if (key === 'invite' && code !== undefined && isInviteCode(code)) return code.toLowerCase();
  }
  return null;
}

/** When the Connect screen should ask for a fresh code: shortly before this one expires (never negative). */
export function msUntilRenewal(expiresAt: string, now: Date = new Date(), marginMs = 30_000): number {
  const expires = Date.parse(expiresAt);
  if (!Number.isFinite(expires)) return 0;
  return Math.max(0, expires - now.getTime() - marginMs);
}
