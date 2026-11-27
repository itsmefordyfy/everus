import { useSyncExternalStore } from 'react';

import { answeredGatesSnapshot, subscribeAnsweredGates } from '../api/answered-gates';

/**
 * The daily gates (`daily:YYYY-MM-DD`, newest first) the partner has answered and this phone hasn't, as the
 * server last said; never the answers themselves. Empty while solo. A screen should still check its own local
 * answer (this phone may have answered since the last refresh) before saying "<name> answered — your turn".
 */
export function useAnsweredByPartner(): readonly string[] {
  return useSyncExternalStore(subscribeAnsweredGates, answeredGatesSnapshot);
}
