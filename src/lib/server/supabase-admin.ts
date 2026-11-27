/**
 * Server-only (API routes): EverUs' calls to Supabase's REST, Auth and Storage APIs.
 *
 *   SUPABASE_URL (or EXPO_PUBLIC_SUPABASE_URL)  the project's URL (not secret)
 *   SUPABASE_SECRET_KEY                         the secret key: service-role reads and writes, Auth admin
 *   EXPO_PUBLIC_SUPABASE_KEY                    the publishable key, sent with a user's own token
 *
 * The caller is always the user Supabase confirms from their access token, never an id the app sends. The
 * everus_ tables deny every direct client access (RLS), so only these service-role calls and the member-checked
 * functions reach them. Never import from app code: it reads the secret key.
 */

const base = () => (process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const secret = () => process.env.SUPABASE_SECRET_KEY ?? '';

/** Whether the server has what it needs to talk to Supabase as the service role. */
export const supabaseAdminConfigured = () => Boolean(base() && secret());

const serviceHeaders = () => ({ apikey: secret(), authorization: `Bearer ${secret()}`, 'content-type': 'application/json', accept: 'application/json' });

const TIMEOUT_MS = 8000;

/** Supabase refused or failed: `code` is the database's reason (`not_member`, `not_signed_in`, …) when it gave one. */
export class SupabaseAdminError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
    this.name = 'SupabaseAdminError';
  }
}

async function answer<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!response.ok) {
    let reason = 'unavailable';
    try {
      const parsed = JSON.parse(text) as { message?: unknown; code?: unknown };
      if (typeof parsed.message === 'string' && /^[a-z_]{2,40}$/.test(parsed.message)) reason = parsed.message;
    } catch {
      // Not JSON: keep the generic reason.
    }
    throw new SupabaseAdminError(reason, response.status);
  }
  return (text ? JSON.parse(text) : null) as T;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The user behind an access token, as Supabase Auth confirms it; null for none, an expired or a refused one. */
export async function userFromToken(token: string): Promise<{ id: string } | null> {
  const response = await fetch(`${base()}/auth/v1/user`, {
    headers: { apikey: secret(), authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) return null;
  const user = (await response.json().catch(() => null)) as { id?: unknown } | null;
  return typeof user?.id === 'string' && UUID.test(user.id) ? { id: user.id } : null;
}

/**
 * Calls an everus_ database function **as the user** (their token), so the function's own checks
 * (auth.uid(), membership) decide. Sent with the publishable key when the server has it, as the app would.
 */
export async function userRpc<T>(token: string, name: string, args: Record<string, unknown> = {}): Promise<T> {
  const apikey = process.env.EXPO_PUBLIC_SUPABASE_KEY || secret();
  const response = await fetch(`${base()}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey, authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return answer<T>(response);
}

/** A service-role read through PostgREST, e.g. `everus_members?select=couple_id&user_id=eq.<id>`. */
export async function serviceSelect<T>(query: string): Promise<T[]> {
  const response = await fetch(`${base()}/rest/v1/${query}`, { headers: serviceHeaders(), signal: AbortSignal.timeout(TIMEOUT_MS) });
  const rows = await answer<unknown>(response);
  return Array.isArray(rows) ? (rows as T[]) : [];
}

/** Calls a server-only everus_ database function as the service role (e.g. `everus_ai_take`). Added by Task 12 (Ask Evy). */
export async function serviceRpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(`${base()}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: serviceHeaders(),
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return answer<T>(response);
}

/** A service-role update through PostgREST (`table?id=eq.<id>`), returning the rows it changed. */
export async function serviceUpdate<T>(query: string, values: Record<string, unknown>): Promise<T[]> {
  const response = await fetch(`${base()}/rest/v1/${query}`, {
    method: 'PATCH',
    headers: { ...serviceHeaders(), prefer: 'return=representation' },
    body: JSON.stringify(values),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const rows = await answer<unknown>(response);
  return Array.isArray(rows) ? (rows as T[]) : [];
}

/** Deletes the anonymous identity itself (Auth admin API). One that is already gone counts as deleted. */
export async function deleteAuthUser(id: string): Promise<void> {
  const response = await fetch(`${base()}/auth/v1/admin/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: serviceHeaders(),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok && response.status !== 404) throw new SupabaseAdminError('delete_user_failed', response.status);
}

export const MEDIA_BUCKET = 'everus-media';
const LIST_PAGE = 1000;
const MAX_DEPTH = 4;
const MAX_FILES = 20_000;

type StorageEntry = { name?: unknown; id?: unknown };

/** Every file under `prefix/` in the bucket, folders walked (Storage lists one level at a time). */
async function listFiles(prefix: string, depth: number, found: string[]): Promise<void> {
  for (let offset = 0; found.length < MAX_FILES; offset += LIST_PAGE) {
    const response = await fetch(`${base()}/storage/v1/object/list/${MEDIA_BUCKET}`, {
      method: 'POST',
      headers: serviceHeaders(),
      body: JSON.stringify({ prefix, limit: LIST_PAGE, offset, sortBy: { column: 'name', order: 'asc' } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const entries = await answer<StorageEntry[] | null>(response);
    const page = Array.isArray(entries) ? entries : [];
    for (const entry of page) {
      if (typeof entry.name !== 'string' || entry.name.length === 0) continue;
      const path = `${prefix}/${entry.name}`;
      // Folders come back with no id.
      if (entry.id === null || entry.id === undefined) {
        if (depth < MAX_DEPTH) await listFiles(path, depth + 1, found);
      } else {
        found.push(path);
      }
    }
    if (page.length < LIST_PAGE) return;
  }
}

/**
 * Deletes every file the couple had in the bucket (`<couple_id>/…`): the database can't delete Storage files,
 * so unlinking and deleting everything end here. Returns how many were removed. Throws on a Storage failure;
 * the caller decides whether that fails the request.
 */
export async function removeCoupleMedia(coupleId: string): Promise<number> {
  if (!UUID.test(coupleId)) throw new SupabaseAdminError('bad_couple', 400);
  const files: string[] = [];
  await listFiles(coupleId, 0, files);
  for (let start = 0; start < files.length; start += LIST_PAGE) {
    const response = await fetch(`${base()}/storage/v1/object/${MEDIA_BUCKET}`, {
      method: 'DELETE',
      headers: serviceHeaders(),
      body: JSON.stringify({ prefixes: files.slice(start, start + LIST_PAGE) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await answer<unknown>(response);
  }
  return files.length;
}
