/**
 * Ask Evy, the AI companion: the public API. Screens for the `companion/*` routes, the entry other features may link
 * to (`/companion`, `/companion/chat?mode=<mode>`; both open the same chat sheet), and what the gating task wires. The server route
 * (`app/api/companion+api.ts`) imports `lib/protocol`, `lib/prompts` and `lib/parse` by their paths, never this file.
 */
export { CompanionSheet, type CompanionSheetProps } from './components/companion-sheet';
export { MODE_ICONS } from './components/mode-icons';
export { ChatScreen, type ChatScreenProps } from './components/chat-screen';
export { ConsentScreen, type ConsentScreenProps } from './components/consent-screen';
export { useCompanionAccess, useCheckinConsent } from './hooks/use-companion';
export { clearHistory } from './api/companion-repo';
export { COMPANION_MODES, isCompanionMode, CONSENT_GATE, DRAFT_TONES, clip, CAPS as DRAFT_CAPS, type CompanionMode, type DraftTone, type DraftRequest } from './lib/protocol';
export { askEvy, type AskOutcome } from './api/companion-client';
export { accessFromError } from './lib/access';
export { CompanionUnavailable } from './components/companion-unavailable';
export { EvyDraftHelper, type EvyDraftHelperProps } from './components/evy-draft-helper';
export { memoryCaptionHelper } from './components/memory-caption-helper';
export { companionAccess, type CompanionAccess } from './lib/access';
export { companionStrings } from './strings';

/**
 * Nothing here is Plus: the companion is the **EverUs Pro** tier (`plan.ai`), gated by the app (`useCompanionAccess` →
 * the no-plan state with `/paywall?reason=ai`) and the server route (`ai_until`). One exception (owner, 2026-11-23): the
 * free chat gives a person without Pro 3 messages in all, counted by the server (`everus_ai_free_*`).
 */
export const PLUS_SURFACES = [] as const;

export const AI_SURFACES = [
  /** `/companion` and `/companion/chat`: every mode. Without EverUs AI the screens show the AI plan state, not the tiles. */
  'companion',
  /** A Connect hub tile or Home shortcut to Ask Evy (Task 7 / 14): may show `ShortcutTile`'s `locked` when `!plan.ai`. */
  'companion.entry',
] as const;
