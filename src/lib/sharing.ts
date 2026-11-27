import type { Flag } from '@/db/schema';

/**
 * Shared / Only me (owner, 2026-11-23): one convention for memories, milestones, plans and albums. The stored flag is
 * `shared` (1 shared with the partner, 0 only on this phone); a row without it (an older fixture) counts as shared.
 */
export const flagOf = (shared: boolean): Flag => (shared ? 1 : 0);

export const isShared = (row: { shared?: number | boolean | null }): boolean => row.shared === undefined || row.shared === null ? true : Number(row.shared) !== 0;

export const isPrivate = (row: { shared?: number | boolean | null }): boolean => !isShared(row);

/**
 * Whether this phone's owner may change who sees the item: only the person who added it (a partner's copy of a shared
 * item must not be turned private for both). A new item (`createdBy` undefined) is the owner's own.
 */
export function canChooseSharing(row: { created_by?: string | null; updated_by?: string | null } | null, me: string): boolean {
  if (!row) return true;
  const maker = row.created_by ?? row.updated_by ?? null;
  return maker === null || maker === me;
}
