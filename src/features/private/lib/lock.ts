/** How long the app may be away before the private space asks again. */
export const RELOCK_AFTER_MS = 60_000;

/**
 * Whether the private space locks again on coming back. Only time in the background counts: the Face ID sheet itself
 * makes the app briefly inactive, which must not lock it. A clock moved backwards never locks (it can't tell).
 */
export function shouldRelock({ lockOn, backgroundedAt, now, afterMs = RELOCK_AFTER_MS }: { lockOn: boolean; backgroundedAt: number | null; now: number; afterMs?: number }): boolean {
  if (!lockOn || backgroundedAt === null) return false;
  return now - backgroundedAt > afterMs;
}

export type LockMethod = 'faceId' | 'touchId' | 'biometrics' | 'passcode';

/** What to call the lock in words ("Lock with Face ID"), from what the phone has enrolled. */
export function lockMethodFor({ os, face, fingerprint }: { os: string; face: boolean; fingerprint: boolean }): LockMethod {
  if (!face && !fingerprint) return 'passcode';
  if (os === 'ios') return face ? 'faceId' : 'touchId';
  return 'biometrics';
}

/**
 * Whether the phone can check it's the owner at all (`SecurityLevel`: 0 none, 1 passcode only, 2–3 biometrics). With
 * nothing set up, the lock couldn't be opened, so it isn't offered.
 */
export function canLock(securityLevel: number): boolean {
  return securityLevel > 0;
}
