import { IdentityError, supabase } from '@/lib/supabase';

import { parseServerState } from '../lib/state';
import {
  CoupleError,
  errorFromServer,
  parseAcceptedInvite,
  parseCreatedInvite,
  parseInvitePreview,
  parsePulledRows,
  type CoupleServer,
} from './protocol';

/**
 * The couple's database functions, called as this phone's anonymous identity (each one checks who is
 * asking and whether they're a member). Their refusals become `CoupleError`s with the database's code.
 */

export const MEDIA_BUCKET = 'everus-media';

function client() {
  if (!supabase) throw new CoupleError('not_configured');
  return supabase;
}

/** A function call; every failure (refusal, offline) throws a CoupleError. Pull is VOLATILE, so this is a POST. */
export async function rpc(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  let result: { data: unknown; error: unknown };
  try {
    result = await client().rpc(name, args);
  } catch (error) {
    throw errorFromServer(error, name);
  }
  if (result.error) {
    const failure = errorFromServer(result.error, name);
    if (__DEV__ && failure.code === 'unknown') console.warn('[couple]', failure.message);
    throw failure;
  }
  return result.data;
}

/** An identity failure as the couple's error codes, so screens explain one kind of error. */
export function coupleErrorFrom(error: unknown): CoupleError {
  if (error instanceof CoupleError) return error;
  if (error instanceof IdentityError) return new CoupleError(error.code);
  return errorFromServer(error, 'identity');
}

export const coupleServer: CoupleServer = {
  state: async () => parseServerState(await rpc('everus_state')),
  createInvite: async (kind, memberId, name) => parseCreatedInvite(await rpc('everus_create_invite', { p_kind: kind, p_member_id: memberId, p_name: name })),
  invitePreview: async (code) => parseInvitePreview(await rpc('everus_invite_preview', { p_code: code })),
  acceptInvite: async (code, memberId, name) => parseAcceptedInvite(await rpc('everus_accept_invite', { p_code: code, p_member_id: memberId, p_name: name })),
  push: async (records) => {
    const applied = await rpc('everus_push', { p_records: records });
    return typeof applied === 'number' ? applied : 0;
  },
  pull: async (cursor, limit) => parsePulledRows(await rpc('everus_pull', { p_since: cursor.since, p_after_tbl: cursor.afterTbl, p_after_id: cursor.afterId, p_limit: limit })),
  unlink: async () => {
    const answer = (await rpc('everus_unlink')) as { couple_id?: unknown } | null;
    return { coupleId: typeof answer?.couple_id === 'string' ? answer.couple_id : null };
  },
  setPushToken: async (token) => {
    await rpc('everus_set_push_token', { p_token: token });
  },
  deleteMe: async () => {
    const answer = (await rpc('everus_delete_me')) as { couple_id?: unknown } | null;
    return { coupleId: typeof answer?.couple_id === 'string' ? answer.couple_id : null };
  },
};
