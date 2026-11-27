/**
 * Ask Evy's local history (`ai_chats` / `ai_messages`, this phone only, never synced): how a message is stored and read
 * back, and which earlier turns a follow-up in the free chat sends. Pure.
 *
 * A person's message is stored as the words shown in their bubble. Evy's is stored as `{ v: 1, mode, result }` JSON, so
 * structured answers (drafts, ideas, matches) reopen as the same cards; it is read back through the same checks as a
 * live reply.
 */
import { decodeLookup } from './memory-lookup';
import { readResult } from './parse';
import { CAPS, clip, isCompanionMode, type ChatTurn, type CompanionMode, type CompanionResult } from './protocol';

export type StoredReply = { mode: CompanionMode; result: CompanionResult };

export function encodeReply(mode: CompanionMode, result: CompanionResult): string {
  return JSON.stringify({ v: 1, mode, result });
}

export function decodeReply(body: string): StoredReply | null {
  try {
    const value: unknown = JSON.parse(body);
    if (typeof value !== 'object' || value === null) return null;
    const { v, mode, result } = value as Record<string, unknown>;
    if (v !== 1 || !isCompanionMode(mode) || typeof result !== 'object' || result === null || Array.isArray(result)) return null;
    const read = readResult(mode, result as Record<string, unknown>);
    return read ? { mode, result: read } : null;
  } catch {
    return null;
  }
}

/** A message as the chat shows it. */
export type ChatMessage = { id: string; role: 'user' | 'assistant'; body: string; createdAt: string };

/** How many earlier turns a chat follow-up carries, and how much of each earlier reply (the gist is enough). */
const OLD_REPLY_CHARS = 500;

/**
 * The turns of the free chat to send with `next`: the latest ones that fit `CAPS.messages`, starting on the person's
 * turn, earlier replies shortened. Structured replies in a chat (none today) and unreadable ones are left out.
 */
export function chatTurns(history: readonly ChatMessage[], next: string): ChatTurn[] {
  const turns: ChatTurn[] = [];
  for (const message of history) {
    if (message.role === 'user') {
      turns.push({ role: 'user', text: clip(message.body, CAPS.message) });
      continue;
    }
    // Memories pulled up from the saved story stand in the chat as one short line (the photos themselves never leave the phone).
    if (decodeLookup(message.body)) {
      turns.push({ role: 'assistant', text: 'I pulled up the saved memories you asked for.' });
      continue;
    }
    const reply = decodeReply(message.body);
    if (reply && 'reply' in reply.result) turns.push({ role: 'assistant', text: clip(reply.result.reply, OLD_REPLY_CHARS) });
  }
  turns.push({ role: 'user', text: clip(next, CAPS.message) });
  let window = turns.slice(-CAPS.messages);
  // Gemini expects the conversation to open with the person.
  while (window.length > 1 && window[0].role !== 'user') window = window.slice(1);
  return window;
}

/** A chat's name in the recent list: the opening words of its first message. */
export function chatTitle(firstMessage: string): string {
  return clip(firstMessage.replace(/\s+/g, ' '), 60);
}

/**
 * What asking again needs: the latest reply, the person's message right before it, and everything before that. Null
 * unless the chat ends on a reply that follows a message of the person's (a failed or pending answer has nothing to redo).
 */
export function lastExchange(history: readonly ChatMessage[]): { reply: ChatMessage; question: ChatMessage; before: ChatMessage[] } | null {
  const reply = history.at(-1);
  const question = history.at(-2);
  if (!reply || reply.role !== 'assistant' || !question || question.role !== 'user') return null;
  return { reply, question, before: history.slice(0, -2) };
}
