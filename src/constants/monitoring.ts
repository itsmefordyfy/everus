/**
 * Where crash and error reports go (Sentry, project everus). A DSN only lets an app send events,
 * so it's safe to ship in the app; the auth token that uploads source maps is not, and lives only
 * in the build environment (SENTRY_AUTH_TOKEN, or .env.sentry-build-plugin).
 */
export const SENTRY_DSN =
  process.env.EXPO_PUBLIC_SENTRY_DSN ??
  'https://8c2e7c4598155c21aeda9b82b02da62c@o4512190137303040.ingest.us.sentry.io/4512486143426560';

/**
 * Share of sessions whose performance (screen loads, slow frames) is sampled; errors are always
 * sent. Above zero also because Sentry names the screen an error happened on from these traces.
 */
export const SENTRY_TRACES_SAMPLE_RATE = 0.2;

/**
 * `store-build-<build number>` in a build for the stores, set only by the release scripts
 * (scripts/release-*.mjs) and EAS production; empty everywhere else. Sentry reports only from such
 * a build: development runs and local release-like builds never do.
 */
export const STORE_BUILD = process.env.EXPO_PUBLIC_STORE_BUILD ?? '';

export const isStoreBuild = (): boolean => STORE_BUILD.startsWith('store-build-');
