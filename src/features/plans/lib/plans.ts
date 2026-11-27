import type { PlanKind, PlanRow, PlanStatus } from '@/db/schema';
import { flagOf, isShared } from '@/lib/sharing';
import { localDay } from '@/lib/dates';

import { normalizeCurrency, parseMoney } from './money';

/**
 * The rules of plans, kept pure: which collection a plan sits in, what's "up next", the month's budget, and turning
 * a form into a row. Times in `planned_for` are ISO timestamps; "which day" is always the phone's local day.
 */

export const PLAN_KINDS: readonly PlanKind[] = ['date_idea', 'wishlist', 'bucket', 'travel', 'goal'];
export const PLAN_STATUSES: readonly PlanStatus[] = ['idea', 'planned', 'done', 'skipped'];

/** Kinds whose date is a planned outing (a date night, a trip): giving them a date makes them "planned". */
const DATED_KINDS: readonly PlanKind[] = ['date_idea', 'travel'];

/** The local day a planned time falls on, or null for none or an unreadable value. */
export function plannedDay(plan: Pick<PlanRow, 'planned_for'>): string | null {
  if (!plan.planned_for) return null;
  const at = new Date(plan.planned_for);
  return Number.isNaN(at.getTime()) ? null : localDay(at);
}

const STATUS_ORDER: Record<PlanStatus, number> = { planned: 0, idea: 1, done: 2, skipped: 3 };

/**
 * A collection's order: planned ones first (soonest first), then ideas (newest first), then done (latest first), and
 * skipped ones last.
 */
export function compareInCollection(a: PlanRow, b: PlanRow): number {
  const byStatus = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
  if (byStatus !== 0) return byStatus;
  if (a.status === 'planned') return (a.planned_for ?? '9999').localeCompare(b.planned_for ?? '9999') || a.created_at.localeCompare(b.created_at);
  if (a.status === 'done') return (b.planned_for ?? b.updated_at).localeCompare(a.planned_for ?? a.updated_at);
  return b.created_at.localeCompare(a.created_at);
}

export type PlanCollections = Record<PlanKind, PlanRow[]>;

/** Every plan in its collection, each collection in `compareInCollection` order. Unknown kinds are left out. */
export function groupPlans(plans: readonly PlanRow[]): PlanCollections {
  const groups = Object.fromEntries(PLAN_KINDS.map((kind) => [kind, [] as PlanRow[]])) as PlanCollections;
  for (const plan of plans) groups[plan.kind]?.push(plan);
  for (const kind of PLAN_KINDS) groups[kind].sort(compareInCollection);
  return groups;
}

/** How many are still open (ideas and planned) in each collection: what a collection's tab counts. */
export function openCounts(plans: readonly PlanRow[]): Record<PlanKind, number> {
  const counts = Object.fromEntries(PLAN_KINDS.map((kind) => [kind, 0])) as Record<PlanKind, number>;
  for (const plan of plans) if (plan.kind in counts && (plan.status === 'idea' || plan.status === 'planned')) counts[plan.kind] += 1;
  return counts;
}

/**
 * The next planned dates: status planned, on today or later (a date earlier today still shows, it may be under way),
 * soonest first.
 */
export function upNext(plans: readonly PlanRow[], now: Date, limit = 3): PlanRow[] {
  const today = localDay(now);
  return plans
    .filter((plan) => plan.status === 'planned' && plan.kind !== 'goal')
    .filter((plan) => {
      const day = plannedDay(plan);
      return day !== null && day >= today;
    })
    .sort((a, b) => (a.planned_for ?? '').localeCompare(b.planned_for ?? '') || a.created_at.localeCompare(b.created_at))
    .slice(0, limit);
}

/** Planned dates whose day has passed and that nobody marked done or skipped: "How did it go?". */
export function toWrapUp(plans: readonly PlanRow[], now: Date): PlanRow[] {
  const today = localDay(now);
  return plans
    .filter((plan) => plan.status === 'planned' && plan.kind !== 'goal')
    .filter((plan) => {
      const day = plannedDay(plan);
      return day !== null && day < today;
    })
    .sort((a, b) => (b.planned_for ?? '').localeCompare(a.planned_for ?? ''));
}

export type MonthBudget = {
  currency: string;
  totalCents: number;
  /** Kinds with a budget this month, largest first. */
  byKind: { kind: PlanKind; cents: number }[];
  /** Plans budgeted in other currencies, summed per currency (not converted). */
  otherCurrencies: { currency: string; cents: number }[];
  /** How many plans carry a budget this month. */
  count: number;
};

/**
 * What the month's plans will cost: planned and done plans dated in `month` (`YYYY-MM`) with a budget, in
 * `currency`; other currencies are kept apart, never converted.
 */
export function monthBudget(plans: readonly PlanRow[], month: string, currency: string): MonthBudget {
  const byKind = new Map<PlanKind, number>();
  const others = new Map<string, number>();
  let totalCents = 0;
  let count = 0;
  for (const plan of plans) {
    if (plan.status !== 'planned' && plan.status !== 'done') continue;
    if (!plan.budget_cents || plan.budget_cents <= 0) continue;
    if (!plannedDay(plan)?.startsWith(`${month}-`)) continue;
    count += 1;
    const planCurrency = normalizeCurrency(plan.currency) ?? currency;
    if (planCurrency !== currency) {
      others.set(planCurrency, (others.get(planCurrency) ?? 0) + plan.budget_cents);
      continue;
    }
    totalCents += plan.budget_cents;
    byKind.set(plan.kind, (byKind.get(plan.kind) ?? 0) + plan.budget_cents);
  }
  return {
    currency,
    totalCents,
    byKind: [...byKind.entries()].map(([kind, cents]) => ({ kind, cents })).sort((a, b) => b.cents - a.cents),
    otherCurrencies: [...others.entries()].map(([code, cents]) => ({ currency: code, cents })),
    count,
  };
}

/** A web link as typed, made openable ("example.com" → "https://example.com"); null when it isn't one. */
export function normalizeLink(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (!/^https?:\/\//i.test(withScheme)) return null;
  const host = withScheme.replace(/^https?:\/\//i, '').split(/[/?#]/)[0];
  if (!host || /\s/.test(withScheme) || !host.includes('.')) return null;
  return withScheme;
}

/** What the plan form holds while editing. */
export type PlanDraft = {
  kind: PlanKind;
  title: string;
  notes: string;
  place: string;
  link: string;
  budget: string;
  currency: string;
  /** ISO timestamp, or null for "no date yet". */
  when: string | null;
  /** Shared with the partner (true) or only on this phone (false). */
  shared: boolean;
};

export type PlanDraftErrors = Partial<Record<'title' | 'link' | 'budget', 'required' | 'invalid'>>;

export function validatePlanDraft(draft: PlanDraft): PlanDraftErrors {
  const errors: PlanDraftErrors = {};
  if (!draft.title.trim()) errors.title = 'required';
  if (draft.link.trim() && !normalizeLink(draft.link)) errors.link = 'invalid';
  if (draft.budget.trim() && parseMoney(draft.budget) === null) errors.budget = 'invalid';
  return errors;
}

/**
 * The row a form saves. A dated outing (date idea, trip) with a date becomes planned; one whose date was cleared goes
 * back to an idea. A done or skipped plan keeps its status. Goals keep theirs: their date is a target, not a booking.
 */
export function planRowFromDraft(draft: PlanDraft, id: string, current?: Pick<PlanRow, 'status'> | null): Record<string, unknown> {
  const budget = draft.budget.trim() ? parseMoney(draft.budget) : null;
  let status: PlanStatus = current?.status ?? 'idea';
  if (DATED_KINDS.includes(draft.kind)) {
    if (draft.when && status === 'idea') status = 'planned';
    if (!draft.when && status === 'planned') status = 'idea';
  }
  return {
    id,
    kind: draft.kind,
    title: draft.title.trim(),
    notes: draft.notes.trim() || null,
    place_name: draft.place.trim() || null,
    link: normalizeLink(draft.link),
    budget_cents: budget,
    currency: budget !== null ? (normalizeCurrency(draft.currency) ?? null) : null,
    planned_for: draft.when,
    status,
    shared: flagOf(draft.shared),
  };
}

/** The form's starting values for a plan (or a new one of `kind`). */
export function draftFromPlan(plan: PlanRow | null, kind: PlanKind, currency: string, budgetText: (cents: number | null) => string): PlanDraft {
  if (!plan) return { kind, title: '', notes: '', place: '', link: '', budget: '', currency, when: null, shared: true };
  return {
    kind: plan.kind,
    title: plan.title,
    notes: plan.notes ?? '',
    place: plan.place_name ?? '',
    link: plan.link ?? '',
    budget: budgetText(plan.budget_cents),
    currency: normalizeCurrency(plan.currency) ?? currency,
    when: plan.planned_for,
    shared: isShared(plan),
  };
}

/** Whether two drafts differ in anything the owner typed (the dirty-form guard). */
export function draftsDiffer(a: PlanDraft, b: PlanDraft): boolean {
  return (Object.keys(a) as (keyof PlanDraft)[]).some((key) => (a[key] ?? '') !== (b[key] ?? ''));
}

export function isPlanKind(value: unknown): value is PlanKind {
  return typeof value === 'string' && (PLAN_KINDS as readonly string[]).includes(value);
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The hour a new date starts at unless the owner picks another: 7 PM, an evening out. */
export const DEFAULT_PLAN_HOUR = 19;

/** When a new date starts: on `day` (from the calendar) at 7 PM, else the coming Saturday at 7 PM. */
export function defaultPlanTime(now: Date, day?: string | null): string {
  const match = day ? DAY.exec(day) : null;
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), DEFAULT_PLAN_HOUR, 0).toISOString();
  const ahead = (6 - now.getDay() + 7) % 7 || 7;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead, DEFAULT_PLAN_HOUR, 0).toISOString();
}

/** A goal's target day stored as a time: local noon, so no time zone shift moves it to another day. */
export function targetDayTime(day: string): string | null {
  const match = DAY.exec(day);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0).toISOString() : null;
}
