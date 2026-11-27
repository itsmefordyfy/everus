import type { CoupleProfileRow, MemoryRow, MilestoneRow, PersonRow, PlanRow } from '@/db/schema';
import { addDays, daysBetween, nextAnniversary, nextYearly } from '@/lib/dates';

import { CONTEXT_CAPS, clip, type ChatContext } from './protocol';

/**
 * What Evy is told about the couple with a chat message (owner, 2026-11-23). Built on the phone from rows already in its
 * database, **only what is shared with the partner**: a memory, plan or milestone marked "Only me" is left out, and the
 * journal, moods, notes' words, answers and photos are never read here. Pure.
 */

export type ChatContextSource = {
  /** The phone's local day. */
  today: string;
  profile: Pick<CoupleProfileRow, 'start_date' | 'apart' | 'next_visit' | 'next_visit_note'> | null;
  milestones: readonly Pick<MilestoneRow, 'title' | 'date' | 'repeats_yearly' | 'shared'>[];
  people: readonly Pick<PersonRow, 'display_name' | 'birthday'>[];
  plans: readonly Pick<PlanRow, 'title' | 'kind' | 'status' | 'planned_for' | 'shared'>[];
  memories: readonly Pick<MemoryRow, 'title' | 'happened_on' | 'place_name' | 'shared'>[];
};

/** How far ahead "coming up" looks. */
export const COMING_DAYS = 90;
const DREAM_KINDS: readonly PlanRow['kind'][] = ['bucket', 'wishlist', 'goal'];
const PLAN_KINDS: readonly PlanRow['kind'][] = ['date_idea', 'travel'];

const noon = (day: string) => new Date(`${day}T12:00:00`);
const title = (value: string) => clip(value, CONTEXT_CAPS.title);

export function buildChatContext(source: ChatContextSource): ChatContext {
  const { today } = source;
  const now = noon(today);
  const context: ChatContext = { today };

  const start = source.profile?.start_date;
  if (start) {
    context.togetherSince = start;
    const next = nextAnniversary(start, now);
    context.anniversary = { inDays: next.inDays, years: next.years };
  }

  const coming: { title: string; date: string }[] = [];
  for (const milestone of source.milestones) {
    if (milestone.shared !== 1 || !milestone.title.trim()) continue;
    const date = milestone.repeats_yearly ? nextYearly(milestone.date, now).date : milestone.date;
    if (date >= today && daysBetween(today, date) <= COMING_DAYS) coming.push({ title: title(milestone.title), date });
  }
  for (const person of source.people) {
    if (!person.birthday || !person.display_name.trim()) continue;
    const date = nextYearly(person.birthday, now).date;
    if (daysBetween(today, date) <= COMING_DAYS) coming.push({ title: title(`${person.display_name}'s birthday`), date });
  }
  coming.sort((a, b) => a.date.localeCompare(b.date));
  if (coming.length) context.coming = coming.slice(0, CONTEXT_CAPS.items);

  const plans = source.plans
    .filter((plan) => plan.shared === 1 && PLAN_KINDS.includes(plan.kind) && (plan.status === 'idea' || plan.status === 'planned') && plan.title.trim())
    .map((plan) => {
      const date = plan.planned_for?.slice(0, 10);
      return { title: title(plan.title), kind: plan.kind === 'travel' ? 'trip' : 'date idea', ...(date ? { date } : {}), when: date ?? '9999-99-99' };
    })
    // Planned dates from today on first, soonest first; then ideas without a date.
    .filter((plan) => plan.when === '9999-99-99' || plan.when >= addDays(today, -1))
    .sort((a, b) => a.when.localeCompare(b.when))
    .slice(0, CONTEXT_CAPS.items)
    .map(({ when: _when, ...plan }) => plan);
  if (plans.length) context.plans = plans;

  const dreams = source.plans
    .filter((plan) => plan.shared === 1 && DREAM_KINDS.includes(plan.kind) && (plan.status === 'idea' || plan.status === 'planned') && plan.title.trim())
    .map((plan) => title(plan.title))
    .slice(0, CONTEXT_CAPS.items);
  if (dreams.length) context.dreams = dreams;

  const memories = source.memories
    .filter((memory) => memory.shared === 1 && memory.title.trim())
    .sort((a, b) => b.happened_on.localeCompare(a.happened_on))
    .slice(0, 6)
    .map((memory) => ({ title: title(memory.title), date: memory.happened_on, ...(memory.place_name?.trim() ? { place: clip(memory.place_name, CONTEXT_CAPS.place) } : {}) }));
  if (memories.length) context.memories = memories;

  const profile = source.profile;
  if (profile?.apart === 1 && (profile.next_visit || profile.next_visit_note?.trim())) {
    context.apart = { ...(profile.next_visit ? { nextVisit: profile.next_visit } : {}), ...(profile.next_visit_note?.trim() ? { note: clip(profile.next_visit_note, CONTEXT_CAPS.note) } : {}) };
  }
  return context;
}
