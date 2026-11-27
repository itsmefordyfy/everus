import { liveRows } from '@/db/read';
import { queryKeys } from '@/db/query-keys';
import type { JournalEntryRow } from '@/db/schema';
import { useDbMutation } from '@/db/use-db-mutation';
import { useDbQuery } from '@/db/use-db-query';
import { useCouple, useMyMemberId } from '@/features/couple';

import { clearMood, getEntry, listEntries, listMoods, removeEntry, saveEntry, setMood, shareEntryAsNote, type EntryWrite } from '../api/journal';
import { moodRange } from '../lib/moods';

export function useEntries() {
  return useDbQuery(queryKeys.journal(), (db) => listEntries(db));
}

export function useEntry(id: string) {
  return useDbQuery(queryKeys.journalEntry(id), (db) => getEntry(db, id));
}

/** The moods of the 30 days ending `today` (today's check included). */
export function useMoodMonth(today: string) {
  const { from, to } = moodRange(today);
  return useDbQuery(queryKeys.moods(from, to), (db) => listMoods(db, from, to));
}

export function useSaveEntry() {
  return useDbMutation((entry: EntryWrite, db) => saveEntry(db, entry));
}

export function useRemoveEntry() {
  return useDbMutation((id: string, db) => removeEntry(db, id));
}

export function useSetMood() {
  return useDbMutation((mood: { date: string; mood: number; note?: string | null }, db) => setMood(db, mood));
}

export function useClearMood() {
  return useDbMutation((date: string, db) => clearMood(db, date));
}

export function useShareEntry() {
  return useDbMutation((input: { entry: JournalEntryRow; noteId: string; partnerId: string | null }, db) => shareEntryAsNote(db, input.entry, { noteId: input.noteId, partnerId: input.partnerId }));
}

/**
 * Who a shared entry goes to: the linked partner, else the partner's own row in `people` (a placeholder before linking,
 * re-keyed to their real id when they connect). The name comes from `people` so it reads the same before and after.
 */
export function useSharePartner(): { id: string | null; name: string | null; linked: boolean } {
  const couple = useCouple();
  const me = useMyMemberId();
  const people = useDbQuery([...queryKeys.people, 'not-me', me], (db) => liveRows('people', { where: 'id != ?', params: [me], orderBy: 'created_at' }, db));
  const rows = people.data ?? [];
  const row = rows.find((person) => person.id === couple.partner?.memberId) ?? rows[0] ?? null;
  const id = couple.partner?.memberId ?? row?.id ?? null;
  const name = row?.display_name?.trim() || couple.partner?.name?.trim() || null;
  return { id, name, linked: couple.status === 'linked' };
}
