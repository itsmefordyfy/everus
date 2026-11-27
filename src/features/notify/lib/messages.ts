import { PARTNER_FALLBACK_NAME, pushStrings } from '../strings';
import { DEFAULT_EVENT_URL, isAppPath, type PartnerEvent } from './events';

export type PartnerPush = { title: string; body: string; data: { url: string; event: PartnerEvent } };

/** A name fit for a notification title: one line, trimmed, at most 40 characters. */
export function pushName(name: string | null | undefined): string {
  const clean = (name ?? '').replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim();
  if (!clean) return PARTNER_FALLBACK_NAME;
  return clean.length > 40 ? `${clean.slice(0, 39)}…` : clean;
}

/**
 * The push the partner receives for `event` from `senderName`; `url` is used only when it is a link inside the app.
 * A heart always says the same thing. Older builds still send a `variant` with a heart; the server route ignores it.
 */
export function partnerPush(event: PartnerEvent, senderName: string | null | undefined, url?: unknown): PartnerPush {
  const copy = pushStrings[event];
  return {
    title: copy.title(pushName(senderName)),
    body: copy.body,
    data: { url: isAppPath(url) ? url : DEFAULT_EVENT_URL[event], event },
  };
}
