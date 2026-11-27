/**
 * Server-only: the couple route (`POST /api/couple`, spec "Server pieces"). Everything else the app does
 * with its own anonymous Supabase session; these steps need the secret key or RevenueCat:
 *
 *   notify            { event, url? }  a push (an older build's `variant` is ignored) to the partner ("Alex is thinking of you"), never any content;
 *                                      one per event type per hour per sender, and only the events the
 *                                      partner left on (their switches travel with their token, see
 *                                      features/notify/lib/push-value.ts) → { sent, throttled? }
 *   share_plan        {}               confirms the caller's `plus` / `ai` entitlements with RevenueCat and
 *                                      writes them on the couple, so one purchase covers both
 *                                      → { plusUntil, aiUntil, payer: 'me' | 'partner' | null }
 *   unlink            {}               everus_unlink as the caller, then the couple's files in the bucket
 *                                      → { coupleId, mediaRemoved }
 *   delete_everything {}               everus_delete_me as the caller, the couple's files, then the anonymous
 *                                      identity itself → { mediaRemoved }
 *
 * The caller is the user Supabase confirms from `Authorization: Bearer <access token>`. Missing server
 * settings answer 503 `not_configured`; the app keeps working and says what's unavailable.
 */

import { EVENT_PREF, isLiveEvent, isPartnerEvent, LIVE_PUSH_TTL_S, pushWindowMs } from '@/features/notify/lib/events';
import { partnerPush } from '@/features/notify/lib/messages';
import { decodePushValue } from '@/features/notify/lib/push-value';
import { PushThrottle } from '@/features/notify/lib/throttle';

import { sendExpoPush } from './push';
import { fetchEntitlements, type Entitlements } from './revenuecat';
import { deleteAuthUser, removeCoupleMedia, serviceSelect, serviceUpdate, supabaseAdminConfigured, SupabaseAdminError, userFromToken, userRpc } from './supabase-admin';

/** What each database refusal means to the app. */
const REFUSALS: Record<string, number> = {
  not_signed_in: 401,
  not_member: 403,
};

type Member = { couple_id: string; member_id: string; display_name: string | null; push_token?: string | null };
type CoupleRow = { plus_until: string | null; ai_until: string | null; payer_user: string | null };

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** One per server instance; the phone keeps its own (features/notify). */
const throttle = new PushThrottle();

/** For tests: a fresh throttle between cases. */
export function resetCoupleRouteForTests(): void {
  (throttle as unknown as { last: Map<string, number> }).last.clear();
}

const enc = encodeURIComponent;

async function memberOf(userId: string): Promise<Member | null> {
  const rows = await serviceSelect<Member>(`everus_members?select=couple_id,member_id,display_name&user_id=eq.${enc(userId)}&limit=1`);
  return rows[0] ?? null;
}

async function partnerOf(me: Member, userId: string): Promise<Member | null> {
  const rows = await serviceSelect<Member>(`everus_members?select=couple_id,member_id,display_name,push_token&couple_id=eq.${enc(me.couple_id)}&user_id=neq.${enc(userId)}&limit=1`);
  return rows[0] ?? null;
}

/** Media removal never fails the request it follows: the rows are already gone, and the files are unreadable without a couple. */
async function removeMediaLogged(coupleId: string | null): Promise<boolean> {
  if (!coupleId) return true;
  try {
    await removeCoupleMedia(coupleId);
    return true;
  } catch (error) {
    // The couple id is logged so the owner can clean the folder by hand.
    console.error(JSON.stringify({ event: 'everus_media_cleanup_failed', coupleId, reason: error instanceof Error ? error.message : String(error) }));
    return false;
  }
}

const coupleIdFrom = (value: unknown): string | null => {
  const id = (value as { couple_id?: unknown } | null)?.couple_id;
  return typeof id === 'string' ? id : null;
};

const isLater = (a: string | null, b: string | null, now: number): boolean => {
  // Whether `a` keeps the couple covered at least as long as `b` would.
  if (!b) return true;
  if (!a) return false;
  const at = Date.parse(a);
  return Number.isFinite(at) && at > now && at >= Date.parse(b);
};

/**
 * The couple's plan after the caller's entitlements: an active caller becomes the payer, unless the partner
 * already pays for at least as long (both paying is rare: the longer one stands); a caller with nothing active
 * clears the plan only when they were the payer. Null: nothing to write.
 */
export function nextCouplePlan(row: CoupleRow, callerId: string, caller: Entitlements, now: number): CoupleRow | null {
  const active = caller.plus !== null || caller.ai !== null;
  if (active) {
    const otherPays = row.payer_user !== null && row.payer_user !== callerId;
    if (otherPays && isLater(row.plus_until, caller.plus, now) && isLater(row.ai_until, caller.ai, now)) return null;
    const next = { plus_until: caller.plus, ai_until: caller.ai, payer_user: callerId };
    return next.plus_until === row.plus_until && next.ai_until === row.ai_until && row.payer_user === callerId ? null : next;
  }
  if (row.payer_user === callerId) return { plus_until: null, ai_until: null, payer_user: null };
  return null;
}

export async function handleCoupleRequest(request: Request): Promise<Response> {
  if (!supabaseAdminConfigured()) return fail('not_configured', 503);
  const token = /^Bearer ([\w.-]{20,4096})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return fail('not_signed_in', 401);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('not an object');
    body = parsed as Record<string, unknown>;
  } catch {
    return fail('bad_request', 400);
  }

  const action = body.action;
  if (action !== 'notify' && action !== 'share_plan' && action !== 'unlink' && action !== 'delete_everything') return fail('bad_request', 400);
  if (action === 'notify' && !isPartnerEvent(body.event)) return fail('bad_request', 400);

  try {
    const user = await userFromToken(token);
    if (!user) return fail('not_signed_in', 401);

    switch (action) {
      case 'notify': {
        const event = body.event;
        if (!isPartnerEvent(event)) return fail('bad_request', 400);
        const me = await memberOf(user.id);
        if (!me) return fail('not_linked', 409);
        const key = `${me.couple_id}:${me.member_id}:${event}`;
        if (!throttle.take(key, Date.now(), pushWindowMs(event))) return Response.json({ sent: false, throttled: true });
        const partner = await partnerOf(me, user.id);
        const target = decodePushValue(partner?.push_token);
        // No phone to reach, or the partner switched this kind off: nothing is sent, and nothing says which.
        if (!partner || !target || target.off.has(EVENT_PREF[event])) return Response.json({ sent: false });
        const push = partnerPush(event, me.display_name, body.url);
        const outcome = await sendExpoPush({ to: target.token, title: push.title, body: push.body, data: push.data, kind: event, ...(isLiveEvent(event) ? { live: { ttl: LIVE_PUSH_TTL_S } } : {}) });
        if (outcome === 'gone') {
          // The app was deleted on that phone: forget the token (only if it's still the one we read).
          await serviceUpdate(`everus_members?couple_id=eq.${enc(partner.couple_id)}&member_id=eq.${enc(partner.member_id)}&push_token=eq.${enc(partner.push_token ?? '')}`, { push_token: null }).catch(() => []);
        }
        if (outcome !== 'sent') throttle.release(key);
        return Response.json({ sent: outcome === 'sent' });
      }
      case 'share_plan': {
        const me = await memberOf(user.id);
        if (!me) return fail('not_linked', 409);
        const check = await fetchEntitlements(user.id);
        if (check.status === 'not_configured') return fail('not_configured', 503);
        if (check.status === 'unknown') {
          console.error(JSON.stringify({ event: 'everus_plan_check_unknown', reason: check.reason }));
          return fail('unavailable', 502);
        }
        const rows = await serviceSelect<CoupleRow>(`everus_couples?select=plus_until,ai_until,payer_user&id=eq.${enc(me.couple_id)}&limit=1`);
        const current = rows[0];
        if (!current) return fail('not_linked', 409);
        const next = nextCouplePlan(current, user.id, check.entitlements, Date.now());
        const saved = next ? ((await serviceUpdate<CoupleRow>(`everus_couples?id=eq.${enc(me.couple_id)}`, next))[0] ?? next) : current;
        return Response.json({
          plusUntil: saved.plus_until,
          aiUntil: saved.ai_until,
          payer: saved.payer_user === null ? null : saved.payer_user === user.id ? 'me' : 'partner',
        });
      }
      case 'unlink': {
        const coupleId = coupleIdFrom(await userRpc(token, 'everus_unlink'));
        return Response.json({ coupleId, mediaRemoved: await removeMediaLogged(coupleId) });
      }
      case 'delete_everything': {
        // Idempotent: a retry after a failure further down finds no couple and deletes what's left.
        const coupleId = coupleIdFrom(await userRpc(token, 'everus_delete_me'));
        const mediaRemoved = await removeMediaLogged(coupleId);
        await deleteAuthUser(user.id);
        return Response.json({ mediaRemoved });
      }
    }
  } catch (error) {
    if (error instanceof SupabaseAdminError && REFUSALS[error.code]) return fail(error.code, REFUSALS[error.code]);
    console.error(JSON.stringify({ event: 'everus_couple_failed', action, status: error instanceof SupabaseAdminError ? error.status : null, reason: error instanceof Error ? error.message : String(error) }));
    return fail('unavailable', 502);
  }
}
