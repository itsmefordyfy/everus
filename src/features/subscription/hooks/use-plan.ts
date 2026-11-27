import { useRouter, type Href } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { readCoupleState, useCouple } from '@/features/couple';
import { tapFeedback } from '@/lib/haptics';

import { customerSnapshot, subscribeCustomer, type CustomerSnapshot } from '../api/customer';
import { paywallHref, type PaywallReason, type PlusFeature } from '../lib/features';
import { canAddMore, isAllowed, LIMIT_FEATURE, resolvePlan, type LimitKey, type PlanView } from '../lib/plan';
import { subscriptionStatus, type SubscriptionStatus } from '../lib/status';

/** This phone's own subscription, as the store last said. */
export function useCustomer(): CustomerSnapshot {
  return useSyncExternalStore(subscribeCustomer, customerSnapshot);
}

/**
 * The couple's plan: this phone's own subscription, or the partner's shared through the couple (the server writes
 * `plus_until` / `ai_until` for the payer). `loading` until the store answered: gates stay open meanwhile.
 */
export function usePlan(): PlanView {
  const { info, known } = useCustomer();
  const couple = useCouple();
  const own = known ? { plus: info?.plus !== null && info?.plus !== undefined, ai: info?.ai !== null && info?.ai !== undefined } : null;
  return resolvePlan({ own, couple: couple.plan });
}

/** The running plan's tier, payer, end date and renewal, for the paywall and the Us tab. */
export function useSubscriptionStatus(): SubscriptionStatus {
  const { info } = useCustomer();
  // Re-reads the couple's dates whenever it changes (the hook re-renders this component).
  useCouple();
  const couple = readCoupleState();
  return subscriptionStatus(info, { plusUntil: couple?.plusUntil ?? null, aiUntil: couple?.aiUntil ?? null });
}

/** Opens the paywall for a feature (or the general one). */
export function openPaywall(router: { push: (href: Href) => void }, reason?: PaywallReason): void {
  router.push(paywallHref(reason) as Href);
}

export type RequirePlus = {
  plan: PlanView;
  /** Whether the feature may be used now (always while the plan is loading). */
  allowed: (feature: PlusFeature) => boolean;
  /** Runs `action` when allowed, else opens the paywall for `feature` instead. Returns whether it ran. */
  requirePlus: (feature: PlusFeature, action?: () => void) => boolean;
  /** For a Free limit: runs `action` while there's room (`count` existing), else opens the paywall. */
  requireRoom: (key: LimitKey, count: number, action?: () => void) => boolean;
  /** Whether one more fits under Free's limit. */
  hasRoom: (key: LimitKey, count: number) => boolean;
  /** Whether to draw the Plus pill on an entry to this feature (only once the plan is known and lacks it). */
  locked: (feature: PlusFeature) => boolean;
};

/** Gates for a screen: check, show the Plus pill, or send to the paywall instead of acting. */
export function useRequirePlus(): RequirePlus {
  const router = useRouter();
  const plan = usePlan();
  const allowed = (feature: PlusFeature) => isAllowed(feature, plan);
  const toPaywall = (reason: PaywallReason) => {
    tapFeedback();
    openPaywall(router, reason);
  };
  return {
    plan,
    allowed,
    locked: (feature) => !allowed(feature),
    requirePlus: (feature, action) => {
      if (allowed(feature)) {
        action?.();
        return true;
      }
      toPaywall(feature);
      return false;
    },
    hasRoom: (key, count) => canAddMore(key, count, plan),
    requireRoom: (key, count, action) => {
      if (canAddMore(key, count, plan)) {
        action?.();
        return true;
      }
      toPaywall(LIMIT_FEATURE[key]);
      return false;
    },
  };
}

/** The plan as known right now, outside React (an event handler with no hook at hand). */
export function currentPlan(now: Date = new Date()): PlanView {
  const { info, known } = customerSnapshot();
  const couple = readCoupleState();
  const running = (until: string | null | undefined) => !!until && Date.parse(until) > now.getTime();
  const linked = couple?.status === 'linked';
  return resolvePlan({
    own: known ? { plus: !!info?.plus, ai: !!info?.ai } : null,
    couple: { plus: linked && running(couple?.plusUntil), ai: linked && running(couple?.aiUntil) },
  });
}

/**
 * `useRequirePlus().requirePlus` for code without the hook: runs `action` when the feature is allowed, else opens
 * the paywall for it. Returns whether it ran.
 */
export function requirePlus(feature: PlusFeature, router: { push: (href: Href) => void }, action?: () => void): boolean {
  if (isAllowed(feature, currentPlan())) {
    action?.();
    return true;
  }
  tapFeedback();
  openPaywall(router, feature);
  return false;
}
