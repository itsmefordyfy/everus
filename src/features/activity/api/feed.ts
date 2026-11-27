import type { SQLiteDatabase } from 'expo-sqlite';

import { liveRows } from '@/db/read';

import type { FeedSource } from '../lib/feed';

/**
 * Reads what the feed is made from, from this phone's open database (the sample couple's while demo is on): notes addressed to
 * me, the partner's reactions to the notes I sent, the memories and plans the partner added, and the time capsules with which
 * of them I have opened. Alone (no partner yet) there is nothing of a partner's to read.
 */
export async function readFeedSource(db: SQLiteDatabase, input: { me: string; partnerId: string | null; partnerName: string; now: Date; today: string; partnerAnsweredToday: boolean }): Promise<FeedSource> {
  const { me, partnerId } = input;
  const base = { me, partnerName: input.partnerName, now: input.now, today: input.today, partnerAnsweredToday: input.partnerAnsweredToday };
  const [capsules, opens] = await Promise.all([
    liveRows('capsules', { where: "kind = 'capsule'", orderBy: 'unlock_at DESC', limit: 40 }, db),
    liveRows('capsule_opens', { where: 'member_id = ?', params: [me], limit: 200 }, db),
  ]);
  const capsuleParts = { capsules: capsules.map(({ id, title, unlock_at }) => ({ id, title, unlock_at })), openedCapsuleIds: new Set(opens.map((open) => open.capsule_id)) };
  if (!partnerId) return { ...base, received: [], reactions: [], memories: [], plans: [], ...capsuleParts };

  const [received, sent, reactions, memories, plans] = await Promise.all([
    liveRows('notes', { where: 'to_member = ?', params: [me], orderBy: 'created_at DESC', limit: 100 }, db),
    liveRows('notes', { where: 'to_member = ?', params: [partnerId], limit: 200 }, db),
    liveRows('note_reactions', { where: 'member_id = ?', params: [partnerId], orderBy: 'updated_at DESC', limit: 100 }, db),
    liveRows('memories', { where: 'created_by = ?', params: [partnerId], orderBy: 'created_at DESC', limit: 40 }, db),
    liveRows('plans', { where: 'created_by = ?', params: [partnerId], orderBy: 'created_at DESC', limit: 40 }, db),
  ]);
  const sentIds = new Set(sent.map((note) => note.id));
  return {
    ...base,
    received: received.map(({ id, kind, deliver_at, created_at }) => ({ id, kind, deliver_at, created_at })),
    reactions: reactions.filter((reaction) => sentIds.has(reaction.note_id)).map(({ id, note_id, member_id, emoji, updated_at }) => ({ id, note_id, member_id, emoji, updated_at })),
    memories: memories.map(({ id, title, created_at }) => ({ id, title, created_at })),
    plans: plans.map(({ id, title, created_at }) => ({ id, title, created_at })),
    ...capsuleParts,
  };
}
