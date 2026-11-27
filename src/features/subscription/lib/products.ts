import type { Tier } from './features';

/**
 * Which plan a store product is (spec: `plus_monthly`, `plus_yearly`, `ai_monthly`, `ai_yearly`), read from its id
 * rather than from the offering's package names, so the dashboard can name packages freely. Pure.
 *
 * Accepted forms: the bare id (`plus_yearly`), a reverse-DNS id (`com.fordytechsolutions.everus.plus_yearly`), a
 * Google Play subscription with its base plan (`plus_yearly:p1y`), or a Play subscription named by tier whose base
 * plan names the period (`plus:monthly`).
 */

export type Period = 'monthly' | 'yearly';

export type ProductPlan = { tier: Tier; period: Period };

const TIERS: readonly Tier[] = ['plus', 'ai'];
const PERIODS: readonly Period[] = ['monthly', 'yearly'];

const isTier = (value: string): value is Tier => (TIERS as readonly string[]).includes(value);
const isPeriod = (value: string): value is Period => (PERIODS as readonly string[]).includes(value);

/**
 * EverUs sells one plan, EverUs Pro, as products `yearly` and `monthly` (owner's setup, 2026-11-23). Pro switches on
 * every feature, so it is the top internal tier (`ai`, which includes Plus). Forms read: `yearly`, `monthly`,
 * `pro_yearly`, `everus_pro_monthly`, a reverse-DNS id ending in one of them, and a Play `yearly:p1y` base plan.
 */
const PRO_TIER: Tier = 'ai';

export function productPlan(productId: string): ProductPlan | null {
  const [base = '', basePlan = ''] = productId.toLowerCase().split(':');
  const last = base.split('.').pop() ?? '';
  const pro = /^(?:(?:everus_)?pro_)?(monthly|yearly)$/.exec(last);
  if (pro && isPeriod(pro[1])) return { tier: PRO_TIER, period: pro[1] };
  const match = /(?:^|_)(plus|ai)_(monthly|yearly)$/.exec(last);
  if (match && isTier(match[1]) && isPeriod(match[2])) return { tier: match[1], period: match[2] };
  if (isTier(last) && isPeriod(basePlan)) return { tier: last, period: basePlan };
  return null;
}

/** The product id the spec names for a plan (what the mock store sells). */
export function productIdOf(plan: ProductPlan): string {
  return `${plan.tier}_${plan.period}`;
}

/** Yearly's saving against twelve monthly payments, as a whole percent; null when it isn't a saving. */
export function yearlySaving(monthlyPrice: number | null, yearlyPrice: number | null): number | null {
  if (!monthlyPrice || !yearlyPrice || monthlyPrice <= 0 || yearlyPrice <= 0) return null;
  const saving = Math.round((1 - yearlyPrice / (monthlyPrice * 12)) * 100);
  return saving >= 1 ? saving : null;
}
