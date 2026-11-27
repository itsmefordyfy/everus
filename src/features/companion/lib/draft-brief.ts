import { CAPS, clip, type DraftRequest, type DraftTone } from './protocol';

/**
 * Asking Evy to write words for a screen (owner, 2026-11-23: "let Evy write it", then Evy across Story, Open-when and Time
 * capsules): the request for her existing `draft` mode, and what comes back made safe to put in a field. Pure. Only what the
 * person typed on that screen goes, plus the partner's name; never memories, the journal or anything else of theirs. The
 * server mode is unchanged, so this needs no redeploy: the framing rides in `intent` and `context`.
 */

export type DraftFraming =
  /** A note that already has a greeting and a sign-off around the words. */
  | 'between'
  /** Words for a field that is not a message to send (a caption, a letter to read later). */
  | 'text';

export type DraftBriefInput = {
  /** What is being written, as a phrase: "a good-night note for my partner", "a short caption for a photo memory". */
  what: string;
  hint: string;
  tone: DraftTone;
  partnerName: string | null;
  /** What the person already filled in on that screen (a title, a day, a place), one line. */
  facts?: string;
  framing: DraftFraming;
};

/** At most this many versions are offered. */
export const MAX_DRAFTS = 3;

export function buildDraftBrief(input: DraftBriefInput): DraftRequest {
  const hint = input.hint.trim();
  const intent = hint ? `${input.what}. What I want to say: ${hint}` : `${input.what}, from the heart, nothing specific in mind.`;
  const name = input.partnerName?.trim();
  const facts = input.facts?.trim();
  const framing =
    input.framing === 'between'
      ? 'The note already opens with a greeting and ends with my name, so write only the words in between: no greeting, no sign-off, no name at the end.'
      : `This is not a message to send to my partner; it is only the words for ${input.what}. No greeting, no sign-off, no hashtags.`;
  const context = [name ? `My partner's name is ${name}.` : null, facts ? `What I have already filled in: ${facts}` : null, framing].filter(Boolean).join(' ');
  return { mode: 'draft', kind: 'message', tone: input.tone, intent: clip(intent, CAPS.intent), context: clip(context, CAPS.context) };
}

const GREETING = /^(dear|hi|hello|hey|my dearest|my love|darling)\b[^\n]{0,40}[,:!]?\s*$/i;

/** The versions Evy returned, trimmed, without a greeting line of their own (the screen has one or needs none), unique, at most three. */
export function cleanDrafts(drafts: readonly unknown[], partnerName: string | null): string[] {
  const name = partnerName?.trim().toLowerCase();
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of drafts) {
    if (typeof raw !== 'string') continue;
    const lines = raw.replace(/\r/g, '').split('\n');
    while (lines.length > 1 && (lines[0].trim() === '' || GREETING.test(lines[0].trim()) || (name && lines[0].trim().toLowerCase().replace(/[,!:]$/, '') === name))) lines.shift();
    const text = lines.join('\n').trim();
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    result.push(text);
    if (result.length === MAX_DRAFTS) break;
  }
  return result;
}
