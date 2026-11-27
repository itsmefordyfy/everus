import type { CompanionMode } from './protocol';

/**
 * Whether Ask Evy can be used on this phone right now, and if not, which calm state to show. Pure. The server checks
 * all of it again (its token, couple and plan checks are the real gate); this only spares a request that can't work.
 */
export type CompanionAccess = 'ready' | 'not_configured' | 'not_linked' | 'no_plan';

export function companionAccess(input: { configured: boolean; status: 'solo' | 'linked' | 'unknown'; ai: boolean; mode?: CompanionMode }): CompanionAccess {
  if (!input.configured) return 'not_configured';
  // The free chat is open to everyone, linked or not (3 messages without Pro, counted by the server; owner, 2026-11-23).
  if ((input.mode ?? 'chat') === 'chat') return 'ready';
  // The plan and the fair use belong to a couple, so every mode needs one (a fresh install that hasn't heard from the
  // server yet counts as solo, as `useCouple` says).
  if (input.status !== 'linked') return 'not_linked';
  if (!input.ai) return 'no_plan';
  return 'ready';
}

/** The server's answers that mean "this can't work until something changes", shown as the same calm states. */
export function accessFromError(error: string): Exclude<CompanionAccess, 'ready'> | 'limit' | 'free_limit' | null {
  if (error === 'not_configured' || error === 'not_linked' || error === 'no_plan' || error === 'limit' || error === 'free_limit') return error;
  return null;
}

/** A time-of-day greeting key. */
export function greetingPart(now: Date): 'morning' | 'afternoon' | 'evening' {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'evening';
}
