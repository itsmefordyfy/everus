import { formatDate, toISODate } from '@/lib/calendar';

import { SUBSCRIPTION_STRINGS as S } from '../strings';
import type { ActiveEntitlement } from './types';

/** A day in the reader's words ("12 March 2027") from an ISO timestamp. */
export const dayOf = (iso: string) => formatDate(toISODate(new Date(iso)), { day: 'numeric', month: 'long', year: 'numeric' });

/** The end of the paid period in words, null for one that never ends. */
export function periodEndDate(entitlement: ActiveEntitlement): string | null {
  return entitlement.expiresAt ? dayOf(entitlement.expiresAt) : null;
}

/**
 * "Yearly · Renews 12 March 2027": the plan's status in Settings and on the plan screen (Ulamin's wording). A cancelled
 * plan says EverUs Pro lasts until the period ends (it isn't free yet), and a failed renewal says so first.
 */
export function describeEntitlement(entitlement: ActiveEntitlement): string {
  const plan = entitlement.period === 'yearly' ? S.yearly : entitlement.period === 'monthly' ? S.monthly : S.title;
  const date = periodEndDate(entitlement);
  if (!date) return `${plan} · ${S.describe.neverExpires}`;
  if (entitlement.billingIssue) return `${plan} · ${S.describe.paymentProblem}`;
  if (!entitlement.willRenew) return `${plan} · ${S.describe.cancelledUntil(date)}`;
  if (entitlement.trial) return `${plan} · ${S.describe.trialUntil(date)}`;
  return `${plan} · ${S.describe.renews(date)}`;
}
