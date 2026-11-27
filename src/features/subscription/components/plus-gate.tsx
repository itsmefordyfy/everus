import { useRouter, type Href } from 'expo-router';
import { useEffect, type ReactNode } from 'react';

import { paywallHref, type PlusFeature } from '../lib/features';
import { isAllowed } from '../lib/plan';
import { usePlan } from '../hooks/use-plan';

export type PlusGateProps = {
  feature: PlusFeature;
  children: ReactNode;
};

/**
 * A whole screen that belongs to Plus (or AI): its content when the couple has the plan (and while the plan is still
 * loading, so nothing flashes locked); otherwise the paywall for that feature takes the screen's place, and Back
 * returns to where the person came from. Nothing behind it is deleted: the screen shows again when the plan returns.
 */
export function PlusGate({ feature, children }: PlusGateProps) {
  const router = useRouter();
  const plan = usePlan();
  const allowed = isAllowed(feature, plan);

  useEffect(() => {
    if (!allowed) router.replace(paywallHref(feature) as Href);
  }, [allowed, feature, router]);

  return allowed ? children : null;
}
