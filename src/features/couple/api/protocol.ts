import type { SyncedTable } from '@/db/schema';

import type { Partner, ServerCoupleState } from '../lib/state';

/**
 * What the couple's server functions (`supabase/migrations/20261122100000_everus.sql`) take and return,
 * read defensively: the server is trusted, but a malformed answer must never become half a couple or a
 * broken row on the phone. Pure, so it is tested without a network.
 */

/** The database's refusals (exception messages, errcode P0001) plus what the app adds itself. */
export const SERVER_ERROR_CODES = [
  'not_signed_in',
  'not_member',
  'bad_kind',
  'bad_member',
  'bad_name',
  'bad_token',
  'not_linked',
  'already_linked',
  'too_many_invites',
  'invalid_code',
  'code_used',
  'code_expired',
  'own_code',
  'bad_batch',
  'batch_too_large',
  'bad_table',
  'bad_record',
  'no_couple',
  'bad_limit',
] as const;

export type ServerErrorCode = (typeof SERVER_ERROR_CODES)[number];

export type CoupleErrorCode =
  | ServerErrorCode
  /** No Supabase values in this build. */
  | 'not_configured'
  /** The EverUs migration hasn't been pasted into this project yet. */
  | 'not_deployed'
  /** Offline or unreachable. */
  | 'network'
  /** Anonymous sign-ins are off in the project. */
  | 'not_enabled'
  | 'rate_limited'
  | 'unknown';

/** `detail` is what the server said beyond the code (`<tbl>/<id>` for `bad_record`), never shown to people. */
export class CoupleError extends Error {
  constructor(
    readonly code: CoupleErrorCode,
    readonly detail?: string,
  ) {
    super(detail ? `${code} (${detail})` : code);
    this.name = 'CoupleError';
  }
}

export const isCoupleError = (error: unknown, code?: CoupleErrorCode): error is CoupleError => error instanceof CoupleError && (code === undefined || error.code === code);

/** Offline or unreachable, as fetch reports it on each platform. */
export const isNetworkFailure = (message: string) => /network request failed|failed to fetch|fetch failed|network error|networkerror|timed out|timeout|aborted|offline|internet connection/i.test(message);

/** A PostgREST error (or anything a call threw) as a CoupleError. */
export function errorFromServer(error: unknown, step: string): CoupleError {
  if (error instanceof CoupleError) return error;
  const record = typeof error === 'object' && error !== null ? (error as { message?: unknown; code?: unknown; details?: unknown }) : {};
  const message = typeof record.message === 'string' ? record.message : String(error);
  const code = typeof record.code === 'string' ? record.code : '';
  const details = typeof record.details === 'string' && record.details !== '' ? record.details : undefined;
  // The function doesn't exist in this project: the migration hasn't been run.
  if (code === 'PGRST202' || code === '42883') return new CoupleError('not_deployed', step);
  const known = SERVER_ERROR_CODES.find((candidate) => candidate === message.trim());
  if (known) return new CoupleError(known, details);
  if (isNetworkFailure(message)) return new CoupleError('network');
  // The database's own message can quote values: only the step and the code travel.
  return new CoupleError('unknown', `${step}: ${code || 'no_code'}`);
}

// ——— Records ———

/** One row sent with `everus_push`. `data` holds the row's columns (bookkeeping and local file paths left out). */
export type PushRecord = {
  tbl: SyncedTable;
  id: string;
  data: Record<string, unknown>;
  updated_at: string;
  updated_by: string;
  deleted: boolean;
};

/** One row of `everus_pull`. `server_at` is the server's clock (the cursor), kept exactly as it came. */
export type PulledRecord = {
  tbl: string;
  id: string;
  data: Record<string, unknown>;
  updated_at: string;
  updated_by: string;
  deleted: boolean;
  server_at: string;
};

/** Where the last pull got to: rows after (server_at, tbl, id). */
export type PullCursor = { since: string | null; afterTbl: string; afterId: string };

export const START_CURSOR: PullCursor = { since: null, afterTbl: '', afterId: '' };

type Json = Record<string, unknown>;
const object = (value: unknown): Json | null => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : null);
const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);
const time = (value: unknown): string | null => (typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null);

/** The well-formed rows of a pull page; anything else is skipped (it can't be applied anyway). */
export function parsePulledRows(value: unknown): PulledRecord[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): PulledRecord[] => {
    const row = object(item);
    if (!row) return [];
    const tbl = text(row.tbl);
    const id = text(row.id);
    const updatedAt = time(row.updated_at);
    const serverAt = time(row.server_at);
    if (!tbl || !id || !updatedAt || !serverAt) return [];
    const deleted = row.deleted === true;
    const data = object(row.data) ?? (deleted ? {} : null);
    if (!data) return [];
    return [{ tbl, id, data, updated_at: updatedAt, updated_by: text(row.updated_by) ?? '', deleted, server_at: serverAt }];
  });
}

// ——— Linking ———

export type InviteKind = 'link' | 'reconnect';

export type CreatedInvite = { code: string; expiresAt: string; kind: InviteKind };
export type InvitePreview = { displayName: string; kind: InviteKind; expiresAt: string };
export type AcceptedInvite = { coupleId: string; memberId: string; partner: Partner | null };

const kind = (value: unknown): InviteKind | null => (value === 'link' || value === 'reconnect' ? value : null);

export function parseCreatedInvite(value: unknown): CreatedInvite {
  const data = object(value);
  const code = text(data?.code);
  const expiresAt = time(data?.expires_at);
  const inviteKind = kind(data?.kind);
  if (!code || !/^[0-9a-f]{64}$/i.test(code) || !expiresAt || !inviteKind) throw new CoupleError('unknown', 'everus_create_invite: bad answer');
  return { code: code.toLowerCase(), expiresAt, kind: inviteKind };
}

export function parseInvitePreview(value: unknown): InvitePreview | null {
  const data = object(value);
  const displayName = text(data?.display_name);
  const inviteKind = kind(data?.kind);
  if (!displayName || !inviteKind) return null;
  return { displayName, kind: inviteKind, expiresAt: time(data?.expires_at) ?? '' };
}

export function parsePartner(value: unknown): Partner | null {
  const data = object(value);
  const memberId = text(data?.member_id);
  return memberId ? { memberId, name: text(data?.display_name) ?? '' } : null;
}

export function parseAcceptedInvite(value: unknown): AcceptedInvite {
  const data = object(value);
  const coupleId = text(data?.couple_id);
  const memberId = text(data?.member_id);
  if (!coupleId || !memberId) throw new CoupleError('unknown', 'everus_accept_invite: bad answer');
  return { coupleId, memberId, partner: parsePartner(data?.partner) };
}

/** The couple's server, as the sync engine and the linking flows use it (the real one or a test's fake). */
export type CoupleServer = {
  state(): Promise<ServerCoupleState>;
  createInvite(kind: InviteKind, memberId: string, name: string): Promise<CreatedInvite>;
  invitePreview(code: string): Promise<InvitePreview | null>;
  acceptInvite(code: string, memberId: string, name: string | null): Promise<AcceptedInvite>;
  /** How many rows the server applied (older or not-allowed rows are skipped silently). */
  push(records: PushRecord[]): Promise<number>;
  pull(cursor: PullCursor, limit: number): Promise<PulledRecord[]>;
  unlink(): Promise<{ coupleId: string | null }>;
  setPushToken(token: string | null): Promise<void>;
  deleteMe(): Promise<{ coupleId: string | null }>;
};
