/**
 * Gates: the key that pairs two people's answers to the same prompt. The server shows the partner's answer row only to
 * a member who has a row with the same gate, so a reveal can only ever pair answers within one gate. Answer and
 * reaction ids are `<gate>:<memberId>`: one per person per gate, so a double tap or a second phone can't duplicate one.
 */

/** A daily question, keyed by the answering phone's own local day (time zones: each phone answers its own "today"). */
export const dailyGate = (day: string) => `daily:${day}`;
export const thisOrThatGate = (pairId: string) => `tot:${pairId}`;
/** One gate per quiz: my self-answers and my guesses go in together, so the partner's arrive only after both are in. */
export const quizGate = (quizId: string) => `quiz:${quizId}`;
export const checkinGate = (isoWeek: string) => `checkin:${isoWeek}`;

export const answerId = (gate: string, memberId: string) => `${gate}:${memberId}`;
export const reactionId = (gate: string, memberId: string) => `${gate}:${memberId}`;

/**
 * The gate prefix each kind of answer uses. Other rows share the `answers` table under a kind without being that
 * activity (Ask Evy's consent switch is `kind = 'checkin'`, gate `ai-consent`), so lists read a kind by its prefix too.
 */
export const KIND_GATE_PREFIX = { daily: 'daily:', this_or_that: 'tot:', quiz: 'quiz:', checkin: 'checkin:' } as const;

const DAILY = /^daily:(\d{4}-\d{2}-\d{2})$/;

/** The day of a daily gate, or null for any other gate. */
export function dayOfDailyGate(gate: string): string | null {
  return DAILY.exec(gate)?.[1] ?? null;
}

/** The part after `prefix:` (a pair, quiz or week id), or null when the gate is of another kind. */
export function gateSubject(gate: string, prefix: 'tot' | 'quiz' | 'checkin'): string | null {
  return gate.startsWith(`${prefix}:`) ? gate.slice(prefix.length + 1) : null;
}
