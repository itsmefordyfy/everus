import { useEffect, useState } from 'react';

import { getReservedRegions, watchReservedRegions, type ReservedRegion } from '@/modules/reserved-regions';

/** The fold, as the system's reserved rect in window points; its width includes the margin content keeps clear of it. */
export type Fold = { x: number; width: number };

/** A fold that runs top to bottom: a tall, thin region. A flat or horizontal one doesn't split columns. */
function verticalFold(regions: readonly ReservedRegion[]): Fold | null {
  const region = regions.find((entry) => entry.kind === 'division' && entry.height > entry.width);
  return region ? { x: region.x, width: region.width } : null;
}

/**
 * Where the open iPhone Duo is folded, while it is partly open and the fold splits the display left from right; null
 * everywhere else (a phone, the closed Duo, the Duo lying flat, a build without the native module).
 */
export function useFold(): Fold | null {
  const [fold, setFold] = useState<Fold | null>(null);
  useEffect(() => {
    let live = true;
    void getReservedRegions().then((regions) => {
      if (live) setFold(verticalFold(regions));
    });
    const stop = watchReservedRegions((regions) => setFold(verticalFold(regions)));
    return () => {
      live = false;
      stop();
    };
  }, []);
  return fold;
}
