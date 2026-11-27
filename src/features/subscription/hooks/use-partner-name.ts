import { liveRows } from '@/db/read';
import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useCouple, useMyMemberId } from '@/features/couple';

/**
 * The partner's name for "Leo subscribes": their nickname or name from the local `people` table, else the couple's
 * copy, else null. (Read here rather than through another feature, so the gates that feature imports don't loop back.)
 */
export function usePartnerName(): string | null {
  const couple = useCouple();
  const me = useMyMemberId();
  const people = useDbQuery(queryKeys.table('people', 'subscription'), (db) => liveRows('people', { orderBy: 'created_at' }, db)).data ?? [];
  const partnerId = couple.partner?.memberId ?? people.find((person) => person.id !== me)?.id ?? null;
  const row = partnerId ? people.find((person) => person.id === partnerId) : undefined;
  return row?.nickname?.trim() || row?.display_name || couple.partner?.name || null;
}
