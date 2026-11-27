import type { PersonRow } from '@/db/schema';

/**
 * The two people from the local `people` table: my row is my member id; the partner's is the other one (their real
 * member id once linked, a placeholder made at onboarding before that). With more than one other row (a reconnect left
 * an old one), the linked partner's id wins, else the most recently updated.
 */
export function splitPeople<T extends Pick<PersonRow, 'id' | 'updated_at'>>(people: readonly T[], me: string, partnerId?: string | null): { me: T | null; partner: T | null } {
  const mine = people.find((person) => person.id === me) ?? null;
  const others = people.filter((person) => person.id !== me);
  const linked = partnerId ? others.find((person) => person.id === partnerId) : undefined;
  const partner = linked ?? [...others].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0] ?? null;
  return { me: mine, partner };
}

/** "Mia & Leo", or just "Mia" before the partner has a name here. */
export function coupleNames(myName: string | null | undefined, partnerName: string | null | undefined): string {
  const names = [myName?.trim(), partnerName?.trim()].filter((name): name is string => !!name);
  return names.join(' & ');
}
