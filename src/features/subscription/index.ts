/**
 * Plans and pricing: Free, EverUs Plus and EverUs AI (AI includes Plus), sold through RevenueCat (a labelled mock
 * store in development builds with no key). One purchase covers both partners: the payer's phone asks the couple route
 * to confirm the entitlement and write it on the couple, and both phones read it.
 *
 * Mount `<SubscriptionSync />` once at the root. Gate with `useRequirePlus()` / `requirePlus()` (an action),
 * `<PlusGate feature>` (a whole screen) and `canAddMore` / `FREE_LIMITS` (Free's limits); mark locked entries with
 * `<PlusBadge />`. Locking never hides or deletes saved rows (`lib/plan.ts`).
 */
export { SubscriptionSync } from './components/subscription-sync';
export { ProCelebrationHost, type ProCelebrationHostProps } from './components/pro-celebration';
export { PaywallScreen, type PaywallScreenProps } from './components/paywall-screen';
export { PlusBadge, type PlusBadgeProps } from './components/plus-badge';
export { PlusGate, type PlusGateProps } from './components/plus-gate';
export { PlusLock, type PlusLockProps } from './components/plus-lock';
export { LockedRow, type LockedRowProps } from './components/locked-row';
export { ProNote, type ProNoteProps } from './components/pro-note';
export { PlanComparison } from './components/plan-comparison';
export { SubscriptionRow } from './components/subscription-row';
export { SettingsPlan } from './components/settings-plan';
export { ProCard, UpgradeCard } from './components/upgrade-card';
export { usePlan, useRequirePlus, requirePlus, currentPlan, openPaywall, useSubscriptionStatus, useCustomer, type RequirePlus } from './hooks/use-plan';
export { useAppliedAccent } from './hooks/use-applied-accent';
export { useLockedAccents, type LockedAccents } from './hooks/use-locked-accents';
export { refreshCustomer, shareWithPartner, purchasesMode, setPurchasesAnalyticsId } from './api/customer';
export { FREE_LIMITS, LIMIT_FEATURE, canAddMore, remainingFree, isAllowed, resolvePlan, savedRowAccess, type LimitKey, type PlanView, type PlanSource } from './lib/plan';
export { PLUS_FEATURES, isPlusFeature, paywallReason, paywallHref, tierOf, type PlusFeature, type PaywallReason, type Tier } from './lib/features';
export { subscriptionStatus, type SubscriptionStatus } from './lib/status';
export { PLAN_ROWS, SUBSCRIPTION_STRINGS, type PlanRow } from './strings';

/** Nothing in the plans feature is itself behind Plus. */
export const PLUS_SURFACES = [] as const;
