import type { AnswerRow, MemoryRow, PlanRow } from '@/db/schema';
import { localDay } from '@/lib/dates';

/** The first photo of a memory, as Home shows it (the full file or its thumbnail, whichever this phone has). */
export type MemoryCover = { memoryId: string; mediaId: string; uri: string | null; thumbUri: string | null };

export type HomeMemory = Pick<MemoryRow, 'id' | 'title' | 'caption' | 'happened_on' | 'place_name' | 'is_favorite' | 'created_at' | 'updated_by'> &
  Partial<Pick<MemoryRow, 'created_by'>> & { cover: MemoryCover | null };

const newestFirst = (a: HomeMemory, b: HomeMemory) => (a.happened_on === b.happened_on ? b.created_at.localeCompare(a.created_at) : a.happened_on < b.happened_on ? 1 : -1);

/** Home's featured memory: the most recent favorite, else the most recent memory with a photo, else none. */
export function pickFeaturedMemory(candidates: readonly HomeMemory[]): HomeMemory | null {
  const sorted = [...candidates].sort(newestFirst);
  return sorted.find((memory) => memory.is_favorite === 1) ?? sorted.find((memory) => memory.cover !== null) ?? null;
}

function plannedDay(plan: Pick<PlanRow, 'planned_for'>): string | null {
  if (!plan.planned_for) return null;
  const at = new Date(plan.planned_for);
  return Number.isNaN(at.getTime()) ? null : localDay(at);
}

/**
 * The next planned dates (the same rule as the Plans tab's "Up next"): status planned, a time on today or later (a date
 * earlier today still shows, it may be under way), goals left out, soonest first.
 */
export function upcomingPlans(plans: readonly PlanRow[], now: Date, limit = 3): PlanRow[] {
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

/** Today's daily-question gate on this phone (`daily:<local day>`); answers pair within one gate. */
export function dailyGate(now: Date): string {
  return `daily:${localDay(now)}`;
}

export type QuestionStatus = { mine: boolean; partner: boolean };

/**
 * Who answered today's gate, from the answers this phone has. The server sends the partner's answer only after mine,
 * so `partner` alone (without `mine`) shows only if the partner's answer reached this phone another way.
 */
export function questionStatus(answers: readonly Pick<AnswerRow, 'member_id'>[], me: string, partnerAnswered = false): QuestionStatus {
  const mine = answers.some((answer) => answer.member_id === me);
  // `partnerAnswered`: the server's signal (`everus_answered_gates`) that the partner answered this gate, sent without
  // their answer, which stays hidden until mine is in. Only worth anything while I haven't answered.
  return { mine, partner: answers.some((answer) => answer.member_id !== me) || (!mine && partnerAnswered) };
}

/** Who made a row: `created_by` (migration v2), else the last editor for a row from an older app. */
export function creatorOf(row: { created_by?: string | null; updated_by: string | null }): string | null {
  return row.created_by ?? row.updated_by;
}

/** How recent something the partner added must be to earn a nudge on Home. */
export const NUDGE_WINDOW_MS = 48 * 60 * 60 * 1000;

/** What to nudge about; the card words it (`HOME_STRINGS.nudge`). */
export type Nudge = { kind: 'question' } | { kind: 'memory'; id: string; title: string } | { kind: 'plan'; id: string; title: string };

export type NudgeInput = {
  /** The linked partner's member id; null alone (no nudges then). */
  partnerId: string | null;
  question: QuestionStatus;
  memories: readonly HomeMemory[];
  plans: readonly PlanRow[];
  now: Date;
};

const recent = (createdAt: string, now: Date) => {
  const at = new Date(createdAt).getTime();
  return !Number.isNaN(at) && now.getTime() - at <= NUDGE_WINDOW_MS && at <= now.getTime() + 60_000;
};

/**
 * One gentle nudge from the partner's side, the most useful first: their answer waiting for mine, then a memory they
 * added in the last two days, then a new idea or plan of theirs. Meaningful over noisy: never more than one.
 */
export function partnerNudge({ partnerId, question, memories, plans, now }: NudgeInput): Nudge | null {
  if (!partnerId) return null;
  if (question.partner && !question.mine) return { kind: 'question' };
  const memory = [...memories].filter((item) => creatorOf(item) === partnerId && recent(item.created_at, now)).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (memory) return { kind: 'memory', id: memory.id, title: memory.title };
  const plan = plans
    .filter((item) => (item.status === 'idea' || item.status === 'planned') && creatorOf(item) === partnerId && recent(item.created_at, now))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (plan) return { kind: 'plan', id: plan.id, title: plan.title };
  return null;
}

/** A couple who hasn't kept anything yet: Home invites them to begin instead of showing empty sections. */
export function isFirstRun(counts: { memoryCount: number; planCount: number }): boolean {
  return counts.memoryCount === 0 && counts.planCount === 0;
}
