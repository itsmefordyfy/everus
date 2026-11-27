import { useSegments } from 'expo-router';
import { useEffect } from 'react';

import { useCouple } from '@/features/couple';
import { setPurchasesAnalyticsId, usePlan } from '@/features/subscription';
import { allowed, analyticsDistinctId, onAnalyticsIdentityChange, posthog, setAnalyticsContext, syncPersonProperties } from '@/lib/analytics';
import { useAppSelector } from '@/store/hooks';
import { selectDemo } from '@/store/settings-slice';

/**
 * The screen's route pattern, e.g. `/memory/[id]` or `/settings`, without route groups. Patterns,
 * not paths, so every memory's screen counts as one screen and no record ids are sent.
 */
function screenName(segments: readonly string[]): string {
  return `/${segments.filter((segment) => !segment.startsWith('(') && segment !== 'index').join('/')}`;
}

/**
 * Headless component mounted once at the root. Keeps PostHog in step with the app: the plan, whether a partner is connected and Demo mode on every event, the person
 * properties, RevenueCat's `$posthogUserId` attribute, and a screen view on each navigation (Expo Router screens
 * aren't tracked automatically). EverUs has no accounts or sign-in, so nobody is identified: PostHog's own anonymous
 * id is the only identity, and no member or couple id is sent.
 */
export function AnalyticsSync() {
  const demo = useAppSelector(selectDemo);
  const couple = useCouple();
  const { plus, ai, loading } = usePlan();
  const screen = screenName(useSegments());
  const linked = couple.status === 'linked';
  const plan = loading ? null : ai ? 'ai' : plus ? 'plus' : 'free';

  useEffect(() => {
    // Sent with every event, so numbers can leave out the sample couple and split Free from Plus.
    setAnalyticsContext({ demo_mode: demo, linked, ...(plan && { plan }) });
  }, [demo, linked, plan]);

  // A person profile for the plan and version, only when they differ from what this phone last sent; never in demo.
  useEffect(() => {
    if (!demo) syncPersonProperties(plan);
  }, [demo, plan]);

  // RevenueCat's PostHog integration needs the same id to put renewals and cancellations on this person. Off: cleared.
  useEffect(() => {
    if (!posthog) return;
    const send = () => void setPurchasesAnalyticsId(allowed ? analyticsDistinctId() : null);
    send();
    return onAnalyticsIdentityChange(send);
  }, []);

  useEffect(() => {
    if (allowed) void posthog?.screen(screen);
  }, [screen]);

  return null;
}
