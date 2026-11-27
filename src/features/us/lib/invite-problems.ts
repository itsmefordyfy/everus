import type { CoupleErrorCode } from '@/features/couple';

import { US_STRINGS } from '../strings';

/** What to offer after a problem: scan or type another code, try the same thing again, or nothing. */
export type InviteProblemAction = 'scan_again' | 'retry' | 'none';

export type InviteProblem = { code: CoupleErrorCode | 'not_found'; title: string; message: string; action: InviteProblemAction };

const P = US_STRINGS.problems;

const PROBLEMS: Partial<Record<CoupleErrorCode | 'not_found', Omit<InviteProblem, 'code'>>> = {
  code_expired: { ...P.expired, action: 'scan_again' },
  code_used: { ...P.used, action: 'scan_again' },
  invalid_code: { ...P.invalid, action: 'scan_again' },
  not_found: { ...P.invalid, action: 'scan_again' },
  own_code: { ...P.ownCode, action: 'scan_again' },
  already_linked: { ...P.alreadyLinked, action: 'none' },
  not_linked: { ...P.notLinked, action: 'none' },
  network: { ...P.offline, action: 'retry' },
  not_configured: { ...P.unavailable, action: 'none' },
  not_deployed: { ...P.unavailable, action: 'none' },
  not_enabled: { ...P.unavailable, action: 'none' },
  rate_limited: { ...P.slowDown, action: 'retry' },
  too_many_invites: { ...P.slowDown, action: 'retry' },
  bad_name: { ...P.noName, action: 'none' },
};

/** The code of a couple error (thrown by `@/features/couple`), read without importing its class. */
function codeOf(error: unknown): CoupleErrorCode | null {
  if (typeof error !== 'object' || error === null) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? (code as CoupleErrorCode) : null;
}

/**
 * Friendly words for a failed connect step (show a code, preview or accept one), never the server's own message. A
 * preview that found nothing (`null`) is passed as 'not_found'. Pure.
 */
export function inviteProblemFor(error: unknown): InviteProblem {
  const code = error === 'not_found' ? 'not_found' : codeOf(error);
  const known = code ? PROBLEMS[code] : undefined;
  if (code && known) return { code, ...known };
  return { code: code ?? 'unknown', ...P.unknown, action: 'retry' };
}
