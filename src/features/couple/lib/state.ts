/**
 * The couple as this phone knows it: alone (`solo`, the app works fully before linking) or linked to a
 * partner. Saved on the phone (`couple-store.ts`) and refreshed from `everus_state()`. Pure.
 */

export type CoupleStatus = 'solo' | 'linked';

export type Partner = { memberId: string; name: string };

export type CoupleState = {
  status: CoupleStatus;
  coupleId: string | null;
  partner: Partner | null;
  /** ISO times the couple's Plus / AI plan runs until (written by the server route), or null. */
  plusUntil: string | null;
  aiUntil: string | null;
};

export const SOLO: CoupleState = { status: 'solo', coupleId: null, partner: null, plusUntil: null, aiUntil: null };

/** What `everus_state()` says: `coupleId` null when this identity is in no couple. */
export type ServerCoupleState = {
  coupleId: string | null;
  /** This phone's member id in the couple (after a reconnect, the one the couple already knew). */
  memberId: string | null;
  myName: string | null;
  partner: Partner | null;
  plusUntil: string | null;
  aiUntil: string | null;
};

export const NO_COUPLE: ServerCoupleState = { coupleId: null, memberId: null, myName: null, partner: null, plusUntil: null, aiUntil: null };

type Json = Record<string, unknown>;
const object = (value: unknown): Json | null => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : null);
const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);
const time = (value: unknown): string | null => (typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null);

export function parseServerState(value: unknown): ServerCoupleState {
  const data = object(value);
  const coupleId = text(data?.couple_id);
  if (!data || !coupleId) return NO_COUPLE;
  const members = Array.isArray(data.members) ? data.members.map(object).filter((member): member is Json => member !== null) : [];
  const me = members.find((member) => member.is_me === true);
  const other = members.find((member) => member.is_me !== true && text(member.member_id));
  return {
    coupleId,
    memberId: text(data.member_id) ?? text(me?.member_id),
    myName: text(me?.display_name),
    partner: other ? { memberId: text(other.member_id) ?? '', name: text(other.display_name) ?? '' } : null,
    plusUntil: time(data.plus_until),
    aiUntil: time(data.ai_until),
  };
}

/** The phone's couple state from the server's answer. A couple of one (the partner not in yet) is still solo. */
export function coupleStateFrom(server: ServerCoupleState): CoupleState {
  if (!server.coupleId || !server.partner) return SOLO;
  return { status: 'linked', coupleId: server.coupleId, partner: server.partner, plusUntil: server.plusUntil, aiUntil: server.aiUntil };
}

/** A saved state read back; null when missing or unreadable (the phone hasn't checked yet). */
export function parseStoredState(value: unknown): CoupleState | null {
  const data = object(value);
  if (!data) return null;
  if (data.status === 'solo') return SOLO;
  if (data.status !== 'linked') return null;
  const coupleId = text(data.coupleId);
  const partner = object(data.partner);
  const memberId = text(partner?.memberId);
  if (!coupleId || !memberId) return null;
  return { status: 'linked', coupleId, partner: { memberId, name: text(partner?.name) ?? '' }, plusUntil: time(data.plusUntil), aiUntil: time(data.aiUntil) };
}

/** Whether the couple's plans are running at `now` (the payer's entitlement, shared by the server). */
export function planOf(state: Pick<CoupleState, 'plusUntil' | 'aiUntil'>, now: Date = new Date()): { plus: boolean; ai: boolean } {
  const until = (value: string | null) => value !== null && Date.parse(value) > now.getTime();
  return { plus: until(state.plusUntil), ai: until(state.aiUntil) };
}

export function sameCoupleState(a: CoupleState | null, b: CoupleState | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
