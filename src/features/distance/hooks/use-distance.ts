import { useCouple } from '@/features/couple';
import { useCoupleProfile, usePeopleView } from '@/features/us';

import { DISTANCE_STRINGS } from '../strings';
import { deviceTimeZone, isValidTimeZone } from '../lib/zones';

export type DistancePerson = {
  name: string;
  city: string | null;
  /** A valid IANA zone, or null while it isn't known. */
  zone: string | null;
};

export type DistanceView = {
  loading: boolean;
  error: boolean;
  refetch: () => void;
  apart: boolean;
  apartSince: string | null;
  nextVisit: string | null;
  note: string | null;
  linked: boolean;
  me: DistancePerson;
  partner: DistancePerson;
};

const knownZone = (zone: string | null | undefined): string | null => (isValidTimeZone(zone) ? zone : null);

/**
 * The "We're apart" settings (the couple's shared profile row) with the two people's places. My clock is always the
 * phone's own zone (my row can lag behind a trip); the partner's comes from their row, which their phone keeps current.
 */
export function useDistance(): DistanceView {
  const people = usePeopleView();
  const profile = useCoupleProfile();
  const couple = useCouple();
  const row = profile.data ?? null;
  const partnerRow = people.partner;
  return {
    loading: people.loading || profile.isPending,
    error: people.error || profile.isError,
    refetch: () => {
      people.refetch();
      void profile.refetch();
    },
    apart: row?.apart === 1,
    apartSince: row?.apart_since ?? null,
    nextVisit: row?.next_visit ?? null,
    note: row?.next_visit_note?.trim() || null,
    linked: couple.status === 'linked',
    me: { name: people.me?.nickname || people.me?.display_name || 'You', city: people.me?.city?.trim() || null, zone: deviceTimeZone() ?? knownZone(people.me?.time_zone) },
    partner: {
      name: partnerRow?.nickname || people.partnerName || DISTANCE_STRINGS.partnerFallback,
      city: partnerRow?.city?.trim() || null,
      zone: knownZone(partnerRow?.time_zone),
    },
  };
}
