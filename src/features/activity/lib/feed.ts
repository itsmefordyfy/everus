import { ACTIVITY_STRINGS as S } from '../strings';

/**
 * The notifications center's feed (owner, 2026-11-23: Home's top button becomes a notifications center), made from rows
 * already on the phone: what the partner sent or did, plus a capsule that is ready. Nothing is stored for it; "new" is
 * anything after the moment the person last looked (`seenAt`). Pure.
 */

export type FeedKind = 'note' | 'pulse' | 'reaction' | 'memory' | 'plan' | 'capsule' | 'question';

export type FeedItem = {
  /** Stable, so a list can key on it. */
  key: string;
  kind: FeedKind;
  /** When it happened, in milliseconds. */
  at: number;
  text: string;
  /** The row it opens (a note, memory, plan or capsule id), when it has one. */
  id: string | null;
};

export type FeedSource = {
  me: string;
  partnerName: string;
  now: Date;
  /** The phone's local day, for "answered today's question". */
  today: string;
  /** Notes addressed to me (letters, good morning / night, pulses), delivered or not. */
  received: readonly { id: string; kind: string; deliver_at: string | null; created_at: string }[];
  /** The partner's reactions to notes I sent. */
  reactions: readonly { id: string; note_id: string; member_id: string; emoji: string; updated_at: string }[];
  /** Memories and plans the partner added. */
  memories: readonly { id: string; title: string; created_at: string }[];
  plans: readonly { id: string; title: string; created_at: string }[];
  /** Time capsules (not open-when letters) and which of them I have opened. */
  capsules: readonly { id: string; title: string; unlock_at: string | null }[];
  openedCapsuleIds: ReadonlySet<string>;
  partnerAnsweredToday: boolean;
};

/** How far back the feed looks. */
export const FEED_DAYS = 30;
/** The most it shows. */
export const FEED_MAX = 40;

const DAY_MS = 86_400_000;
const time = (iso: string) => Date.parse(iso);

export function buildFeed(source: FeedSource): FeedItem[] {
  const now = source.now.getTime();
  const since = now - FEED_DAYS * DAY_MS;
  const name = source.partnerName;
  const items: FeedItem[] = [];
  const add = (item: FeedItem) => {
    if (Number.isFinite(item.at) && item.at >= since && item.at <= now) items.push(item);
  };

  for (const note of source.received) {
    // A note scheduled for later isn't news until its time comes.
    const at = time(note.deliver_at ?? note.created_at);
    if (note.kind === 'pulse') add({ key: `pulse:${note.id}`, kind: 'pulse', at, text: S.feed.pulse(name), id: null });
    else add({ key: `note:${note.id}`, kind: 'note', at, text: note.kind === 'good_morning' ? S.feed.goodMorning(name) : note.kind === 'good_night' ? S.feed.goodNight(name) : S.feed.note(name), id: note.id });
  }
  for (const reaction of source.reactions) {
    if (reaction.member_id === source.me) continue;
    add({ key: `reaction:${reaction.id}:${reaction.emoji}`, kind: 'reaction', at: time(reaction.updated_at), text: S.feed.reaction(name, reaction.emoji), id: reaction.note_id });
  }
  for (const memory of source.memories) add({ key: `memory:${memory.id}`, kind: 'memory', at: time(memory.created_at), text: S.feed.memory(name, memory.title), id: memory.id });
  for (const plan of source.plans) add({ key: `plan:${plan.id}`, kind: 'plan', at: time(plan.created_at), text: S.feed.plan(name, plan.title), id: plan.id });
  for (const capsule of source.capsules) {
    if (!capsule.unlock_at || source.openedCapsuleIds.has(capsule.id)) continue;
    add({ key: `capsule:${capsule.id}`, kind: 'capsule', at: time(capsule.unlock_at), text: S.feed.capsule(capsule.title), id: capsule.id });
  }
  if (source.partnerAnsweredToday) {
    // Dated at the start of the phone's day: the server only says "today", never when.
    add({ key: `question:${source.today}`, kind: 'question', at: Math.min(now, new Date(`${source.today}T00:00:00`).getTime()), text: S.feed.question(name), id: null });
  }

  return items.sort((a, b) => b.at - a.at).slice(0, FEED_MAX);
}

/** How many items are newer than the moment the person last looked. */
export function unreadCount(items: readonly FeedItem[], seenAt: number): number {
  return items.filter((item) => item.at > seenAt).length;
}

/** "Just now", "5 min ago", "3 h ago", "Yesterday", or the day for anything older. */
export function timeAgo(at: number, now: Date, formatDay: (date: Date) => string): string {
  const diff = now.getTime() - at;
  if (diff < 60_000) return S.ago.now;
  if (diff < 3_600_000) return S.ago.minutes(Math.floor(diff / 60_000));
  if (diff < DAY_MS) return S.ago.hours(Math.floor(diff / 3_600_000));
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (at >= yesterday && at < startOfToday) return S.ago.yesterday;
  return formatDay(new Date(at));
}
