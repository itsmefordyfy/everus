import type { SyncedTable, TableName } from './schema';

export type SyncedTableInfo = {
  name: SyncedTable;
  /** The table this one's rows hang off; it is always listed earlier. */
  parent?: SyncedTable;
  /** Columns holding a local file (`documents://` URI) to upload; `MEDIA_REMOTE_COLUMN` names where its bucket path goes. */
  media?: string[];
};

/**
 * Tables shared with the partner, **parents before children** (push and apply in this order). A new
 * synced table is added here in the same change as its migration. Left out on purpose: the private
 * journal, moods and AI history (this phone only, the partner must never see them) and the sync
 * bookkeeping tables.
 */
export const SYNCED_TABLES: readonly SyncedTableInfo[] = [
  { name: 'couple_profile', media: ['cover_photo'] },
  { name: 'people', media: ['photo'] },
  { name: 'milestones', media: ['photo'] },
  { name: 'memories' },
  { name: 'memory_media', parent: 'memories', media: ['uri', 'thumb_uri'] },
  { name: 'albums' },
  { name: 'album_memories', parent: 'albums' },
  { name: 'answers' },
  { name: 'answer_reactions' },
  { name: 'challenge_runs' },
  { name: 'challenge_days', parent: 'challenge_runs' },
  { name: 'plans' },
  { name: 'plan_votes', parent: 'plans' },
  { name: 'budgets' },
  { name: 'budget_entries', parent: 'budgets' },
  { name: 'savings_accounts' },
  { name: 'savings_entries', parent: 'savings_accounts' },
  { name: 'notes', media: ['media', 'bg_media'] },
  { name: 'note_reads', parent: 'notes' },
  { name: 'note_reactions', parent: 'notes' },
  { name: 'capsules', media: ['cover'] },
  { name: 'capsule_items', parent: 'capsules', media: ['media'] },
  { name: 'capsule_opens', parent: 'capsules' },
  { name: 'visit_plans' },
];

/** For each media column, the column that holds the uploaded file's path in the `everus-media` bucket. */
export const MEDIA_REMOTE_COLUMN: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  couple_profile: { cover_photo: 'cover_photo_remote_path' },
  people: { photo: 'photo_remote_path' },
  memory_media: { uri: 'remote_path', thumb_uri: 'thumb_remote_path' },
  milestones: { photo: 'photo_remote_path' },
  notes: { media: 'media_remote_path', bg_media: 'bg_media_remote_path' },
  capsules: { cover: 'cover_remote_path' },
  capsule_items: { media: 'media_remote_path' },
};

const SYNCED_NAMES = new Set<string>(SYNCED_TABLES.map((table) => table.name));

export function isSynced(table: string): table is SyncedTable {
  return SYNCED_NAMES.has(table);
}

export function syncedTableInfo(table: TableName): SyncedTableInfo | undefined {
  return SYNCED_TABLES.find((info) => info.name === table);
}

/**
 * Shared / Only me (owner, 2026-11-23): the tables whose rows carry a `shared` flag (migration v3). One convention for all:
 * `shared = 0` keeps the row (and what hangs off it) on this phone; the sync engine never sends it, and a row that was
 * shared before is sent as a deletion so the partner's copy goes. Left out on purpose: love notes and open-when letters
 * (addressed to the partner), daily answers and check-ins (shared by design), capsules (both add to one, locked for both),
 * and the journal, moods and Evy's chats (always private, never synced). `budget_entries` has its own flag only for an
 * expense with no budget (v5); one in a budget is saved with `shared = 1` and follows its budget through PRIVACY_CHILDREN.
 */
export const PRIVACY_TABLES: readonly SyncedTable[] = ['memories', 'milestones', 'plans', 'albums', 'budgets', 'savings_accounts', 'budget_entries'];

/** Rows that follow their owner's flag: hidden with it, and brought back with it. */
export const PRIVACY_CHILDREN: Readonly<Partial<Record<SyncedTable, readonly { column: string; owner: SyncedTable }[]>>> = {
  memory_media: [{ column: 'memory_id', owner: 'memories' }],
  album_memories: [
    { column: 'album_id', owner: 'albums' },
    { column: 'memory_id', owner: 'memories' },
  ],
  plan_votes: [{ column: 'plan_id', owner: 'plans' }],
  budget_entries: [{ column: 'budget_id', owner: 'budgets' }],
  savings_entries: [{ column: 'account_id', owner: 'savings_accounts' }],
};

/** A plain pointer from a shared row to an owner that may be private: sent as null while that owner is. */
export const PRIVACY_LINKS: readonly { table: SyncedTable; column: string; owner: SyncedTable }[] = [
  { table: 'milestones', column: 'memory_id', owner: 'memories' },
  { table: 'plans', column: 'memory_id', owner: 'memories' },
  { table: 'albums', column: 'cover_memory_id', owner: 'memories' },
  { table: 'budgets', column: 'plan_id', owner: 'plans' },
  { table: 'budget_entries', column: 'plan_id', owner: 'plans' },
  { table: 'budget_entries', column: 'memory_id', owner: 'memories' },
];

export function hasSharingFlag(table: string): boolean {
  return (PRIVACY_TABLES as readonly string[]).includes(table);
}
