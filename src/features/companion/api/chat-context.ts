import type { SQLiteDatabase } from 'expo-sqlite';

import { getDb } from '@/db/init';
import { liveRow, liveRows } from '@/db/read';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { localDay } from '@/lib/dates';

import { buildChatContext } from '../lib/chat-context';
import type { ChatContext } from '../lib/protocol';

/**
 * Reads what Evy may be told about the couple from this phone's open database (the demo garden's while demo is on), at the
 * moment a chat message is sent. Only shared rows are asked for, and never the journal, moods or answers. Returns undefined
 * if anything can't be read: the chat then carries on without personal context, never fails.
 */
export async function readChatContext(db: SQLiteDatabase = getDb(), now: Date = new Date()): Promise<ChatContext | undefined> {
  try {
    const [profile, milestones, people, plans, memories] = await Promise.all([
      liveRow('couple_profile', COUPLE_PROFILE_ID, db),
      liveRows('milestones', { where: 'shared = 1', orderBy: 'date', limit: 60 }, db),
      liveRows('people', {}, db),
      liveRows('plans', { where: "shared = 1 AND status IN ('idea', 'planned')", orderBy: 'created_at DESC', limit: 60 }, db),
      liveRows('memories', { where: 'shared = 1', orderBy: 'happened_on DESC', limit: 12 }, db),
    ]);
    return buildChatContext({ today: localDay(now), profile, milestones, people, plans, memories });
  } catch {
    return undefined;
  }
}
