import { createClient, isAuthApiError, isAuthRetryableFetchError, type Session, type SupabaseClient } from '@supabase/supabase-js';
import Storage from 'expo-sqlite/kv-store';
import { AppState } from 'react-native';

import { readKeychain, writeKeychain } from './keychain';

/**
 * EverUs' Supabase client (the project all the owner's apps share; everything EverUs keeps there is
 * `everus_…`). Each phone is an invisible **anonymous** identity: nobody ever signs in or sees an
 * account (owner's call, 2026-11-22: partners connect by QR). The identity is made lazily, the first
 * time the phone shows or scans a code (`ensureIdentity`), so the app works alone and offline before.
 *
 * The session is kept in the app's key-value store (`everus-auth`), and its refresh token is mirrored
 * in the Keychain, which outlives deleting the app on iPhone: a reinstall on the same phone restores the
 * same identity, and with it the couple (Pawfetti does the same).
 */

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';

export const AUTH_STORAGE_KEY = 'everus-auth';
const KEYCHAIN_KEY = 'everus-auth:refresh-token';

function createSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  const client = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      // The key-value store the app already persists settings in (AsyncStorage-compatible).
      storage: Storage,
      storageKey: AUTH_STORAGE_KEY,
      autoRefreshToken: true,
      persistSession: true,
      // Native apps get sessions from the auth calls themselves, never from a URL.
      detectSessionInUrl: false,
    },
  });

  // Refresh tokens only while the app is in front: timers don't run reliably in the background, and a
  // refresh firing on resume would race the first sync.
  if (process.env.EXPO_OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    });
  }

  // Every new refresh token replaces the Keychain copy (they are single use); signing out forgets it.
  client.auth.onAuthStateChange((event, session) => {
    if (session) writeKeychain(KEYCHAIN_KEY, session.refresh_token);
    else if (event === 'SIGNED_OUT') writeKeychain(KEYCHAIN_KEY, '');
  });

  return client;
}

/** Null when this build has no Supabase values: everything stays on the phone (features say `not_configured`). */
export const supabase = createSupabase();

export type IdentityErrorCode = 'not_configured' | 'not_enabled' | 'rate_limited' | 'network' | 'unknown';

export class IdentityError extends Error {
  constructor(readonly code: IdentityErrorCode) {
    super(code);
    this.name = 'IdentityError';
  }
}

function toIdentityError(error: unknown): IdentityError {
  if (error instanceof IdentityError) return error;
  if (isAuthRetryableFetchError(error) || error instanceof TypeError) return new IdentityError('network');
  if (isAuthApiError(error)) {
    // "Allow anonymous sign-ins" is off in the project.
    if (error.code === 'anonymous_provider_disabled') return new IdentityError('not_enabled');
    if (error.code === 'over_request_rate_limit') return new IdentityError('rate_limited');
  }
  return new IdentityError('unknown');
}

let restoring: Promise<Session | null> | null = null;

/**
 * The stored session, else the Keychain's copy after a reinstall; null when this phone has never had an
 * identity (or it can't be restored). Never makes a new one. One restore at a time.
 */
export function restoreSession(): Promise<Session | null> {
  if (!supabase) return Promise.resolve(null);
  const client = supabase;
  restoring ??= (async () => {
    const { data } = await client.auth.getSession();
    if (data.session) return data.session;
    const saved = readKeychain(KEYCHAIN_KEY);
    if (!saved) return null;
    const restored = await client.auth.refreshSession({ refresh_token: saved }).catch(() => null);
    return restored?.data.session ?? null;
  })().finally(() => {
    restoring = null;
  });
  return restoring;
}

/** This phone's identity's user id, when it has one; never makes one (sync uses this). */
export async function currentUserId(): Promise<string | null> {
  try {
    return (await restoreSession())?.user.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Whether this phone has an identity to come back to (a stored session or the Keychain's copy), even
 * when it can't be restored right now (offline): then "solo" must not be concluded yet.
 */
export async function hasSavedIdentity(): Promise<boolean> {
  if (!supabase) return false;
  if (readKeychain(KEYCHAIN_KEY)) return true;
  try {
    return (await supabase.auth.getSession()).data.session !== null;
  } catch {
    return false;
  }
}

let making: Promise<string> | null = null;

/**
 * This phone's identity: the one it has (or the Keychain's after a reinstall), else a new anonymous one,
 * made once however many callers ask at the same moment. Needs internet the first time.
 */
export function ensureIdentity(): Promise<string> {
  if (!supabase) return Promise.reject(new IdentityError('not_configured'));
  const client = supabase;
  making ??= (async () => {
    try {
      const existing = await restoreSession();
      if (existing) return existing.user.id;
      const { data, error } = await client.auth.signInAnonymously();
      if (error) throw error;
      if (!data.user) throw new IdentityError('unknown');
      return data.user.id;
    } catch (error) {
      throw toIdentityError(error);
    }
  })().finally(() => {
    making = null;
  });
  return making;
}

/** Forgets this phone's identity (after its server data was deleted). The Keychain copy goes with it. */
export async function forgetIdentity(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut({ scope: 'local' });
  writeKeychain(KEYCHAIN_KEY, '');
}
