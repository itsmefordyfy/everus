import type { Tier } from './features';
import type { ActiveEntitlement, CustomerInfo, SubscriptionStore } from './types';

/**
 * What the paywall and the Us tab say about the running plan: which tier, who pays, until when, and whether it
 * renews. Pure.
 */

/** The server stores an entitlement with no expiry as this far-off time (see `lib/server/revenuecat.ts`). */
const LIFETIME_YEAR = 9999;

export type SubscriptionStatus =
  | { kind: 'free' }
  | {
      kind: 'active';
      tier: Tier;
      payer: 'me' | 'partner';
      /** ISO end of the paid period (or the date it renews); null when it never ends or isn't known. */
      until: string | null;
      /** Known only for this phone's own subscription; null for the partner's. */
      willRenew: boolean | null;
      trial: boolean;
      billingIssue: boolean;
      store: SubscriptionStore | null;
    };

const active = (until: string | null, now: Date) => until !== null && Date.parse(until) > now.getTime();
const endOf = (until: string | null) => (until && new Date(until).getUTCFullYear() < LIFETIME_YEAR ? until : null);

/** My own entitlement first (I can see whether it renews), else the couple's plan the partner pays for. */
export function subscriptionStatus(own: CustomerInfo | null, couple: { plusUntil: string | null; aiUntil: string | null }, now: Date = new Date()): SubscriptionStatus {
  const mine: ActiveEntitlement | null = own?.ai ?? own?.plus ?? null;
  if (mine) {
    return {
      kind: 'active',
      tier: own?.ai ? 'ai' : 'plus',
      payer: 'me',
      until: mine.expiresAt,
      willRenew: mine.expiresAt === null ? null : mine.willRenew,
      trial: mine.trial,
      billingIssue: mine.billingIssue,
      store: mine.store,
    };
  }
  const ai = active(couple.aiUntil, now);
  const plus = ai || active(couple.plusUntil, now);
  if (!plus) return { kind: 'free' };
  return {
    kind: 'active',
    tier: ai ? 'ai' : 'plus',
    payer: 'partner',
    until: endOf(ai ? couple.aiUntil : couple.plusUntil),
    willRenew: null,
    trial: false,
    billingIssue: false,
    store: null,
  };
}

/** Whether a customer's entitlements differ in a way the couple should hear about (a new plan, a renewal, an end). */
export function entitlementKey(info: CustomerInfo | null): string {
  if (!info) return '-|-';
  return `${info.plus?.expiresAt ?? (info.plus ? 'life' : '-')}|${info.ai?.expiresAt ?? (info.ai ? 'life' : '-')}`;
}

/** An entitlement read back from a cache that has run out since (the plan lapsed while the app was closed) is dropped. */
export function withoutExpired(info: CustomerInfo, now: Date = new Date()): CustomerInfo {
  const keep = (entitlement: ActiveEntitlement | null) => (entitlement && (entitlement.expiresAt === null || Date.parse(entitlement.expiresAt) > now.getTime()) ? entitlement : null);
  return { ...info, plus: keep(info.plus), ai: keep(info.ai) };
}

/**
 * Whether this phone should tell the server its plan changed (`share_plan`), given what it last shared for this
 * couple: a change to share, or a plan of mine that ended (so the server takes it off the couple). A phone with
 * nothing of its own, that never shared anything here, leaves the couple's plan to the partner who pays.
 */
export function shouldSharePlan(input: { lastShared: string | null; coupleId: string; ownKey: string; force?: boolean }): boolean {
  if (input.force) return true;
  const key = `${input.coupleId}|${input.ownKey}`;
  if (input.lastShared === key) return false;
  const sharedMineHere = input.lastShared !== null && input.lastShared.startsWith(`${input.coupleId}|`) && !input.lastShared.endsWith('|-|-');
  return input.ownKey !== '-|-' || sharedMineHere;
}
