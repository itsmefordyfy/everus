import { EVY_SAYS } from '../evy-says-strings';

/**
 * Evy's line on Home: one thing worth saying right now, chosen by rules over what the phone already knows (the anniversary,
 * what is coming up, today's question, whether a date is planned, when the last memory was). Pure and deterministic: the same
 * day gives the same line, a new day gives another variant, and nothing is said that the data doesn't show. No AI call.
 */

export type SaysFeeling = 'happy' | 'excited' | 'thinking' | 'listening' | 'love';
export type SaysAction = 'anniversary-note' | 'ideas' | 'note' | 'question' | 'plan' | 'memory' | 'evy';

export type EvySays = {
  /** Stable for the same situation (`kind`), so a dismissal can be remembered for the day. */
  kind: string;
  feeling: SaysFeeling;
  text: string;
  action: { kind: SaysAction; label: string } | null;
};

export type EvySaysInput = {
  now: Date;
  name: string;
  partnerName: string | null;
  /** The next anniversary: whole days away (0 is today) and how many years it will be; null before a start date is set. */
  anniversary: { inDays: number; years: number } | null;
  /** The nearest milestone or birthday within the next week, other than the anniversary. */
  soonEvent: { title: string; inDays: number } | null;
  /** Apart mode with a next visit set: days until they are together. */
  visitInDays: number | null;
  questionAnswered: boolean;
  hasPlannedDate: boolean;
  /** Days since the newest memory happened; null when there is none. */
  daysSinceMemory: number | null;
  /** A number that changes once a day (days since the epoch), to rotate the variants. */
  seed: number;
};

/** A memory older than this makes Evy ask for a new one. */
export const MEMORY_GAP_DAYS = 14;
/** An anniversary this close, or a visit this close, is worth a line. */
export const ANNIVERSARY_WINDOW_DAYS = 14;
export const VISIT_WINDOW_DAYS = 7;

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (_match, key: string) => values[key] ?? '');
const pick = <T,>(list: readonly T[], seed: number): T => list[Math.abs(seed) % list.length];

export function daySeed(now: Date): number {
  return Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86_400_000);
}

export function evySays(input: EvySaysInput): EvySays {
  const partner = input.partnerName?.trim() || EVY_SAYS.partnerFallback;
  const values = { name: input.name, partner };
  const say = (kind: string, feeling: SaysFeeling, templates: readonly string[], extra: Record<string, string>, action: EvySays['action']): EvySays => ({
    kind,
    feeling,
    text: fill(pick(templates, input.seed), { ...values, ...extra }),
    action,
  });
  const A = EVY_SAYS.action;

  const anniversary = input.anniversary;
  if (anniversary && anniversary.inDays === 0) {
    return say('anniversary-today', 'excited', EVY_SAYS.anniversaryToday, { years: anniversary.years === 1 ? '1 year' : `${anniversary.years} years` }, { kind: 'anniversary-note', label: A.anniversaryNote });
  }
  if (anniversary && anniversary.inDays > 0 && anniversary.inDays <= ANNIVERSARY_WINDOW_DAYS) {
    return say('anniversary-soon', 'thinking', EVY_SAYS.anniversarySoon, { n: EVY_SAYS.days(anniversary.inDays) }, { kind: 'ideas', label: A.ideas });
  }
  if (input.visitInDays !== null && input.visitInDays > 0 && input.visitInDays <= VISIT_WINDOW_DAYS) {
    return say('visit-soon', 'love', EVY_SAYS.visitSoon, { n: EVY_SAYS.days(input.visitInDays) }, { kind: 'ideas', label: A.ideas });
  }
  if (input.soonEvent && input.soonEvent.inDays >= 0 && input.soonEvent.inDays <= 7) {
    const n = input.soonEvent.inDays === 0 ? 'today' : EVY_SAYS.days(input.soonEvent.inDays);
    return say('event-soon', 'thinking', EVY_SAYS.eventSoon, { title: input.soonEvent.title, n }, { kind: 'note', label: A.note });
  }
  if (!input.questionAnswered) return say('question', 'listening', EVY_SAYS.question, {}, { kind: 'question', label: A.question });
  if (!input.hasPlannedDate) return say('plan', 'thinking', EVY_SAYS.plan, {}, { kind: 'ideas', label: A.plan });
  if (input.daysSinceMemory === null || input.daysSinceMemory >= MEMORY_GAP_DAYS) return say('memory', 'happy', EVY_SAYS.memory, {}, { kind: 'memory', label: A.memory });

  const hour = input.now.getHours();
  const part = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
  return say(`hello-${part}`, 'happy', EVY_SAYS.hello[part], {}, { kind: 'evy', label: A.evy });
}
