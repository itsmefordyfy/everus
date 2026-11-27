/**
 * Turns the app's own rows into what Ask Evy sends, trimmed to the protocol's caps. Pure. Each builder picks only the
 * fields Evy needs: memory titles, captions, dates and places (never photos or coordinates), both partners' check-in
 * answers only with both consents, and a journal entry only when the person attached it.
 */
import type { AnswerRow, JournalEntryRow, MemoryRow, MilestoneRow } from '@/db/schema';

import {
  CAPS,
  clip,
  CONSENT_GATE,
  type CheckinPair,
  type CheckinSummaryRequest,
  type JournalAttachment,
  type MemoryItem,
  type MemorySearchRequest,
  type RecapRequest,
} from './protocol';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_ID = /^[A-Za-z0-9_:-]+$/;

type MemoryFields = Pick<MemoryRow, 'id' | 'title' | 'caption' | 'happened_on' | 'place_name' | 'is_favorite'>;
type MilestoneFields = Pick<MilestoneRow, 'title' | 'date'>;

const optional = (value: string | null, max: number) => (value && value.trim() ? clip(value, max) : null);

function memoryItem(row: MemoryFields): MemoryItem | null {
  if (!DAY.test(row.happened_on) || !SAFE_ID.test(row.id) || row.id.length > CAPS.memoryId || !row.title.trim()) return null;
  return { id: row.id, title: clip(row.title, CAPS.memoryTitle), caption: optional(row.caption, CAPS.memoryCaption), date: row.happened_on, place: optional(row.place_name, CAPS.place) };
}

/** The asker's visible memories (the rows on this phone), newest first, at most `CAPS.memories`. Null when there are none. */
export function memorySearchRequest(question: string, rows: readonly MemoryFields[]): MemorySearchRequest | null {
  const memories = [...rows]
    .sort((a, b) => b.happened_on.localeCompare(a.happened_on))
    .map(memoryItem)
    .filter((item): item is MemoryItem => item !== null)
    .slice(0, CAPS.memories);
  if (memories.length === 0 || !question.trim()) return null;
  return { mode: 'memory_search', question: clip(question, CAPS.question), memories };
}

/** A year's memories (favorites first when there are too many, then told in date order) and milestones. Null when the year is empty. */
export function recapRequest(year: number, memoryRows: readonly MemoryFields[], milestoneRows: readonly MilestoneFields[]): RecapRequest | null {
  const prefix = `${year}-`;
  const memories = memoryRows
    .filter((row) => row.happened_on.startsWith(prefix))
    .sort((a, b) => b.is_favorite - a.is_favorite || a.happened_on.localeCompare(b.happened_on))
    .slice(0, CAPS.recapMemories)
    .sort((a, b) => a.happened_on.localeCompare(b.happened_on))
    .map(memoryItem)
    .filter((item): item is MemoryItem => item !== null)
    .map(({ title, caption, date, place }) => ({ title, caption, date, place }));
  const milestones = milestoneRows
    .filter((row) => row.date.startsWith(prefix) && DAY.test(row.date) && row.title.trim())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, CAPS.milestones)
    .map((row) => ({ title: clip(row.title, CAPS.milestoneTitle), date: row.date }));
  if (memories.length === 0 && milestones.length === 0) return null;
  return { mode: 'recap', year, memories, milestones };
}

/** Years that have a memory or a milestone, newest first (the recap's year choice). */
export function yearsWithMoments(memoryDays: readonly string[], milestoneDays: readonly string[]): number[] {
  const years = new Set<number>();
  for (const day of [...memoryDays, ...milestoneDays]) {
    const year = Number.parseInt(day.slice(0, 4), 10);
    if (DAY.test(day) && Number.isFinite(year)) years.add(year);
  }
  return [...years].sort((a, b) => b - a);
}

// ---------------------------------------------------------------------------------------------
// Consent and check-ins

export type ConsentChoice = 'yes' | 'no' | null;
export type ConsentStatus = { me: ConsentChoice; partner: ConsentChoice; both: boolean };

const choiceOf = (row: Pick<AnswerRow, 'value'> | null | undefined): ConsentChoice => (row?.value === 'yes' ? 'yes' : row?.value === 'no' ? 'no' : null);

/**
 * Both partners' "Let Evy read our check-ins" choices, from the consent rows on this phone. The partner's row only
 * reaches this phone once this phone has its own (the server's reveal rule), so `partner` is null until both chose.
 */
export function consentStatus(rows: readonly Pick<AnswerRow, 'gate' | 'member_id' | 'value'>[], me: string): ConsentStatus {
  const consentRows = rows.filter((row) => row.gate === CONSENT_GATE);
  const mine = choiceOf(consentRows.find((row) => row.member_id === me));
  const partner = choiceOf(consentRows.find((row) => row.member_id !== me));
  return { me: mine, partner, both: mine === 'yes' && partner === 'yes' };
}

/** The weekly check-in's questions, by the keys Connect stores (`CheckinValue`); any other key is shown as it is. */
const CHECKIN_QUESTIONS: Record<string, string> = {
  mood: 'How the week felt, from 1 (hard) to 5 (wonderful)',
  appreciated: 'Something I appreciated this week',
  need: 'Something I need',
  hope: 'A hope for next week',
};

function answerFields(value: string | null): Record<string, string> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      const fields: Record<string, string> = {};
      for (const [key, field] of Object.entries(parsed)) {
        if (typeof field === 'string' && field.trim()) fields[key] = field.trim();
        else if (typeof field === 'number' && Number.isFinite(field)) fields[key] = String(field);
      }
      return fields;
    }
  } catch {
    // A plain-text answer.
  }
  return value.trim() ? { answer: value.trim() } : {};
}

/** This week's check-in answers of both partners, question by question. */
export function checkinPairs(rows: readonly Pick<AnswerRow, 'gate' | 'member_id' | 'value'>[], week: string, me: string): CheckinPair[] {
  const gate = `checkin:${week}`;
  const mine = answerFields(rows.find((row) => row.gate === gate && row.member_id === me)?.value ?? null);
  const theirs = answerFields(rows.find((row) => row.gate === gate && row.member_id !== me)?.value ?? null);
  const keys = [...new Set([...Object.keys(CHECKIN_QUESTIONS), ...Object.keys(mine), ...Object.keys(theirs)])];
  return keys
    .filter((key) => mine[key] !== undefined || theirs[key] !== undefined)
    .slice(0, CAPS.checkinAnswers)
    .map((key) => ({
      question: clip(CHECKIN_QUESTIONS[key] ?? (key === 'answer' ? 'Check-in' : key), CAPS.question),
      mine: mine[key] !== undefined ? clip(mine[key], CAPS.answer) : null,
      partner: theirs[key] !== undefined ? clip(theirs[key], CAPS.answer) : null,
    }));
}

/**
 * The "Our week" request, or why it can't be made: both must have said yes, and both must have answered something.
 * Consent is never assumed: the flags come only from the two consent rows.
 */
export function checkinSummaryRequest(consent: ConsentStatus, week: string, pairs: readonly CheckinPair[]): CheckinSummaryRequest | 'needs_consent' | 'nothing' {
  if (!consent.both) return 'needs_consent';
  if (!pairs.some((pair) => pair.mine !== null && pair.partner !== null)) return 'nothing';
  return { mode: 'checkin_summary', consent: { me: true, partner: true }, week, answers: [...pairs] };
}

/** One journal entry the person chose to attach to one chat message. */
export function journalAttachment(entry: Pick<JournalEntryRow, 'title' | 'body'>): JournalAttachment | null {
  const body = entry.body?.trim();
  if (!body) return null;
  return { kind: 'journal', title: optional(entry.title, CAPS.journalTitle), body: clip(body, CAPS.journalBody) };
}
