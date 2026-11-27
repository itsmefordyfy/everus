import * as Sentry from '@sentry/react-native';
import { isRunningInExpoGo } from 'expo';

import { isStoreBuild, SENTRY_DSN, SENTRY_TRACES_SAMPLE_RATE } from '@/constants/monitoring';

/** Follows Expo Router screen changes, so each error shows which screen it happened on. */
export const navigationIntegration = Sentry.reactNavigationIntegration({
  enableTimeToInitialDisplay: !isRunningInExpoGo(),
});

/**
 * Starts crash and error reporting: crashes, unhandled errors and `reportError` calls. Everything
 * the couple writes (notes, private entries, Evy chats, photos, money) stays on the phone and in
 * their own account: reports carry the error, the device, the screen and the feature, never
 * personal data.
 */
export function initMonitoring() {
  Sentry.init({
    dsn: SENTRY_DSN,
    // Store builds only (App Store, Google Play, TestFlight, made by the release scripts): errors in
    // development and in local release-like builds stay on this Mac and never reach Sentry or its quota.
    enabled: !__DEV__ && isStoreBuild(),
    environment: 'production',
    sendDefaultPii: false,
    tracesSampleRate: SENTRY_TRACES_SAMPLE_RATE,
    integrations: [navigationIntegration],
    // Native-only features Expo Go doesn't include.
    enableNativeFramesTracking: !isRunningInExpoGo(),
    beforeBreadcrumb(breadcrumb) {
      // Console logs can hold whatever was being debugged (notes, chat text); keep them out.
      if (breadcrumb.category === 'console') return null;
      // A tap is named by its control's accessibility label, which can hold a partner's name.
      if (breadcrumb.category === 'touch') return { ...breadcrumb, message: 'Touch event', data: undefined };
      return breadcrumb;
    },
  });
}

/** The part of the app an error came from, as a `feature` tag to filter by in Sentry. */
export type Feature =
  | 'app'
  | 'database'
  | 'settings'
  | 'couple'
  | 'notes'
  | 'private'
  | 'capsules'
  | 'milestones'
  | 'plans'
  | 'money'
  | 'story'
  | 'companion'
  | 'connect'
  | 'subscription'
  | 'notify'
  | 'widgets'
  | 'watch'
  | 'backup'
  | 'distance';

const reportListeners = new Set<() => void>();

/** Told each time a caught error is reported (never with the error itself): the rating prompt stays away from a couple having a bad time. */
export function onReportedError(listener: () => void): () => void {
  reportListeners.add(listener);
  return () => {
    reportListeners.delete(listener);
  };
}

/**
 * Reports an error the app recovered from (the screen shows a message or carries on), tagged with
 * its feature. `details` are short, non-personal facts (an error code, a step), never what a
 * couple wrote or named. Development builds log it instead (Sentry is off there).
 */
export function reportError(error: unknown, feature: Feature, details?: Record<string, string | number | boolean | null>): void {
  if (__DEV__) console.warn(`[${feature}]`, error, details ?? '');
  Sentry.captureException(error instanceof Error ? error : new Error(String(error)), {
    tags: { feature },
    extra: details,
  });
  for (const listener of reportListeners) listener();
}

export { Sentry };
