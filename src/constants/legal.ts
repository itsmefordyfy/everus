/**
 * The published legal pages, on EverUs's own site (the `fordytech-marketing` project, `src/app/everus`). The paywall,
 * About and Privacy open these; the Apple and Google store listings use the same addresses. If the site moves, change
 * them here only. `EXPO_PUBLIC_TERMS_URL` / `EXPO_PUBLIC_PRIVACY_URL` still override the two for a test build.
 */
const SITE = 'https://everus.fordytechsolutions.com';

export const LEGAL_URLS = {
  terms: process.env.EXPO_PUBLIC_TERMS_URL || `${SITE}/terms`,
  privacy: process.env.EXPO_PUBLIC_PRIVACY_URL || `${SITE}/privacy`,
  support: `${SITE}/support`,
} as const;

/**
 * EverUs's support address, the one published on its support page (the `fordytech-marketing` site's `src/lib/everus.ts`).
 * The rating question's "Write to us" opens the phone's mail app addressed to it, so the couple reads and sends the message.
 */
export const SUPPORT_EMAIL = 'support@fordytechsolutions.com';

/** EverUs's Facebook page, opened in the in-app browser from About (owner's request, 2026-11-27). */
export const FACEBOOK_URL = 'https://www.facebook.com/profile.php?id=61596628304259';

/** EverUs's App Store page (the same address as the marketing site's `appStoreUrl`). Settings → About → Rate EverUs opens its review form; there is no Google Play listing yet. */
export const APP_STORE_URL = 'https://apps.apple.com/ph/app/everus-couples-journal/id6838041975';
