/**
 * The private space ("Just for you"): a journal, gratitude, reflections, notes and a daily mood, kept only on this
 * phone. `journal_entries` and `moods` are local tables (never in SYNCED_TABLES), the partner never sees them and the
 * AI never reads them; the one way out is "Share with partner", which copies an entry's words into a love note after
 * asking. Routes: `/private` (home), `/private/new?kind=entry|gratitude|reflection|note`, `/private/[id]`.
 */
export { PrivateStack } from './components/private-stack';
export { PrivateHome, newEntryHref } from './components/private-home';
export { NewEntryEditor, EditEntryEditor, type NewEntryEditorProps, type EditEntryEditorProps } from './components/entry-editor';
export { isJournalKind, JOURNAL_KINDS } from './lib/entries';
export { REFLECTION_PROMPTS, promptById, type ReflectionPrompt } from './content/reflection-prompts';
export { PRIVATE_STRINGS } from './strings';

/**
 * Plus surfaces for the gating task. The private space is Free in the spec (plan section 8: "private journal"), so
 * nothing in it is gated today; this is the one place a Plus line could go if the owner wants one.
 */
export const PLUS_SURFACES = [
  // None gated. Candidate only, not built: a mood history beyond the 30-day chart (months, a year view) would be a
  // natural Plus extra; the 30-day chart and everything else here stay Free.
] as const satisfies readonly string[];
