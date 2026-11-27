import * as LocalAuthentication from 'expo-local-authentication';
import { useEffect, useState } from 'react';

import { canLock, lockMethodFor, type LockMethod } from '../lib/lock';
import { PRIVATE_STRINGS } from '../strings';

export type DeviceLock = {
  /** Null until the phone has answered. */
  available: boolean | null;
  method: LockMethod;
  /** "Face ID", "Touch ID"…, for the words around the lock. */
  methodLabel: string;
};

/** What the phone can check the owner with (Face ID, a fingerprint, the passcode), read once when shown. */
export function useDeviceLock(): DeviceLock {
  const [state, setState] = useState<{ available: boolean | null; method: LockMethod }>({ available: null, method: 'passcode' });
  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const [level, types] = await Promise.all([LocalAuthentication.getEnrolledLevelAsync(), LocalAuthentication.supportedAuthenticationTypesAsync()]);
        const enrolled = level >= LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK;
        const method = lockMethodFor({
          os: process.env.EXPO_OS ?? 'ios',
          face: enrolled && types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION),
          fingerprint: enrolled && types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT),
        });
        if (current) setState({ available: canLock(level), method });
      } catch {
        // A build without the native module, or the phone refused to say: offer the passcode wording and let
        // authenticate() report what really happens.
        if (current) setState({ available: true, method: 'passcode' });
      }
    })();
    return () => {
      current = false;
    };
  }, []);
  return { ...state, methodLabel: PRIVATE_STRINGS.lock.methods[state.method] };
}

export type AuthOutcome = 'success' | 'cancelled' | 'unavailable' | 'failed';

/**
 * Asks the phone to check it's the owner: Face ID or a fingerprint first, falling back to the device passcode (the
 * system's own fallback, so a failed face scan never locks the owner out).
 */
export async function authenticateOwner(promptMessage: string): Promise<AuthOutcome> {
  try {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage, disableDeviceFallback: false, cancelLabel: PRIVATE_STRINGS.lock.notNow });
    if (result.success) return 'success';
    switch (result.error) {
      case 'user_cancel':
      case 'system_cancel':
      case 'app_cancel':
        return 'cancelled';
      case 'not_enrolled':
      case 'passcode_not_set':
      case 'not_available':
        return 'unavailable';
      default:
        return 'failed';
    }
  } catch {
    return 'failed';
  }
}
