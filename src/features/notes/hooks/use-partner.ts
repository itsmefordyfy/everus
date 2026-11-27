import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useCouple, useMyMemberId } from '@/features/couple';

import { readPeople } from '../api/notes';
import { NOTES_STRINGS } from '../strings';

export type PartnerView = {
  /** The partner's member id: the linked one, else the placeholder `people` row onboarding made (re-keyed on linking). */
  memberId: string | null;
  name: string;
  myName: string;
  me: string;
  /** Linked: notes reach them. Solo: they're kept and reach them once connected. */
  linked: boolean;
};

/**
 * Who "you" and "them" are for letters. Names come from the local `people` table (works before and after linking),
 * falling back to the name the couple record has, then to "your partner".
 */
export function usePartner(): PartnerView {
  const couple = useCouple();
  const me = useMyMemberId();
  const people = useDbQuery(queryKeys.table('people', 'notes-partner'), readPeople);
  const rows = people.data ?? [];
  const mine = rows.find((person) => person.id === me);
  const partnerId = couple.partner?.memberId ?? rows.find((person) => person.id !== me)?.id ?? null;
  const partnerRow = partnerId ? rows.find((person) => person.id === partnerId) : undefined;
  const name = partnerRow?.nickname || partnerRow?.display_name || couple.partner?.name || NOTES_STRINGS.partnerFallback;
  return {
    memberId: partnerId,
    name,
    myName: mine?.nickname || mine?.display_name || NOTES_STRINGS.meFallback,
    me,
    linked: couple.status === 'linked',
  };
}

/** A member's display name: me, the partner, or the partner's name for anyone else (a member who reconnected). */
export function nameOf(partner: PartnerView, member: string | null): string {
  return member === partner.me ? partner.myName : partner.name;
}
