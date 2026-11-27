import type { JournalEntryRow, JournalKind } from '@/db/schema';

import { promptById } from '../content/reflection-prompts';
import { PRIVATE_STRINGS } from '../strings';

export const JOURNAL_KINDS: readonly JournalKind[] = ['entry', 'gratitude', 'reflection', 'note'];

export function isJournalKind(value: unknown): value is JournalKind {
  return typeof value === 'string' && (JOURNAL_KINDS as readonly string[]).includes(value);
}

export type KindFilter = JournalKind | 'all';
export type EntryFilter = { kind: KindFilter; query: string };

/** Lowercase without accents, so "cafe" finds "Café". */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function searchableText(entry: JournalEntryRow): string {
  const prompt = entry.kind === 'reflection' ? (promptById(entry.prompt_id)?.text ?? '') : '';
  return fold([entry.title ?? '', entry.body ?? '', prompt].join('\n'));
}

/** The entries of a kind (or all) whose title, words or prompt hold every word searched for. */
export function filterEntries(entries: readonly JournalEntryRow[], filter: EntryFilter): JournalEntryRow[] {
  const words = fold(filter.query).split(/\s+/).filter(Boolean);
  return entries.filter((entry) => {
    if (filter.kind !== 'all' && entry.kind !== filter.kind) return false;
    if (!words.length) return true;
    const text = searchableText(entry);
    return words.every((word) => text.includes(word));
  });
}

const pad = (value: number) => String(value).padStart(2, '0');

/** The local `YYYY-MM` an entry was written in (its `created_at` is UTC). */
export function monthKeyOf(timestamp: string): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** "November 2026" in the phone's own words. */
export function monthTitle(key: string): string {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export type EntryMonth = { key: string; title: string; data: JournalEntryRow[] };

/** Entries (already newest first) grouped by the month they were written, in the same order. */
export function groupEntriesByMonth(entries: readonly JournalEntryRow[], titleOf: (key: string) => string = monthTitle): EntryMonth[] {
  const groups: EntryMonth[] = [];
  for (const entry of entries) {
    const key = monthKeyOf(entry.created_at);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.data.push(entry);
    else groups.push({ key, title: titleOf(key), data: [entry] });
  }
  return groups;
}

/** What a list row calls an entry: its title, else its prompt, else the gratitude heading, else its first line. */
export function entryTitle(entry: Pick<JournalEntryRow, 'kind' | 'title' | 'body' | 'prompt_id'>): string {
  const title = entry.title?.trim();
  if (title) return title;
  if (entry.kind === 'reflection') {
    const prompt = promptById(entry.prompt_id);
    if (prompt) return prompt.text;
  }
  if (entry.kind === 'gratitude') return PRIVATE_STRINGS.editor.gratitudeHeading;
  const firstLine = (entry.body ?? '')
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean);
  return firstLine ?? PRIVATE_STRINGS.entries.untitled;
}

/** The words with the gratitude template's numbering taken out: what's left is what was really written. */
function writtenWords(body: string): string {
  return body
    .split('\n')
    .map((line) => line.replace(/^\s*\d+[.)]\s*/, '').trim())
    .join('')
    .trim();
}

export type EntryDraft = { kind: JournalKind; title: string; body: string };
export type EntryErrors = { body?: string };

/** An entry needs some words of its own (a title, or a body beyond the gratitude template). */
export function validateEntry(draft: EntryDraft): EntryErrors {
  if (draft.title.trim() || writtenWords(draft.body)) return {};
  return { body: PRIVATE_STRINGS.editor.emptyError };
}

export type EntryForm = EntryDraft & { mood: number | null; promptId: string | null };

/** The row Save writes (insert or update by the form's id). The prompt is kept only on a reflection. */
export function entryRowFromDraft(id: string, form: EntryForm): Pick<JournalEntryRow, 'id' | 'kind' | 'title' | 'body' | 'mood' | 'prompt_id'> {
  const title = form.title.trim();
  const body = form.body.trim();
  return {
    id,
    kind: form.kind,
    title: title || null,
    body: body || null,
    mood: form.mood,
    prompt_id: form.kind === 'reflection' ? form.promptId : null,
  };
}

/** A short preview of an entry's words for its row, on one line. */
export function entryExcerpt(entry: Pick<JournalEntryRow, 'body'>, max = 120): string {
  const text = (entry.body ?? '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
