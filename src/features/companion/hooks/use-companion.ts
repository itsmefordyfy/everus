import { useState } from 'react';

import { queryKeys } from '@/db/query-keys';
import { liveRow } from '@/db/read';
import { useDbQuery } from '@/db/use-db-query';
import { useCouple, useMyMemberId } from '@/features/couple';
import { usePlan } from '@/features/subscription';
import { track } from '@/lib/analytics';

import { companionServerConfigured } from '../api/endpoint';
import { askEvy } from '../api/companion-client';
import { setEvyQuota } from './use-evy-quota';
import { addMessage, consentRows, getChat, listChats, listMessages, removeMessage, setCheckinConsent, startChat } from '../api/companion-repo';
import { companionAccess, type CompanionAccess } from '../lib/access';
import { chatTitle, encodeReply } from '../lib/history';
import type { CompanionErrorCode, CompanionMode, CompanionRequest, CompanionUsage } from '../lib/protocol';
import { consentStatus, type ConsentStatus } from '../lib/request-builders';

/** Whether Ask Evy can be used now, and the partner's name for the screens that mention them. */
export function useCompanionAccess(mode: CompanionMode = 'chat'): { access: CompanionAccess; partnerName: string | null; pro: boolean } {
  const couple = useCouple();
  // This phone's own subscription counts as well as the couple's: the couple's plan only arrives once the server has
  // confirmed it with RevenueCat, so reading it alone told the person who just subscribed that Evy was still Pro-only.
  const { ai } = usePlan();
  return { pro: ai, access: companionAccess({ configured: companionServerConfigured(), status: couple.status, ai, mode }), partnerName: couple.partner?.name ?? null };
}

/** My display name (for the greeting), from the people table. */
export function useMyName(): string | null {
  const me = useMyMemberId();
  const person = useDbQuery(queryKeys.person(me), (db) => liveRow('people', me, db));
  return person.data?.display_name ?? null;
}

export function useRecentChats() {
  return useDbQuery(queryKeys.aiChats, (db) => listChats(db));
}

/** Both partners' "Let Evy read our check-ins" choices, and a setter for mine. */
export function useCheckinConsent(): { status: ConsentStatus | null; loading: boolean; error: boolean; set: (choice: 'yes' | 'no') => Promise<void> } {
  const me = useMyMemberId();
  const rows = useDbQuery([...queryKeys.answers('ai-consent'), me], (db) => consentRows(db));
  return {
    status: rows.data ? consentStatus(rows.data, me) : null,
    loading: rows.isPending,
    error: rows.isError,
    set: (choice) => setCheckinConsent(choice),
  };
}

export type EvyFailure = { error: CompanionErrorCode; retry: () => void };

/**
 * One conversation with Evy: its saved messages, and `ask` to send a request. The person's words are saved first, then
 * Evy's answer when it arrives; a failure isn't saved, it's shown with Try again (which resends the same request).
 * `chatId` is made when the screen opens, so a double tap can't start two conversations.
 */
export function useEvyChat(mode: CompanionMode, chatId: string) {
  const messages = useDbQuery(queryKeys.aiMessages(chatId), (db) => listMessages(chatId, db));
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<EvyFailure | null>(null);
  const [usage, setUsage] = useState<CompanionUsage | null>(null);

  const deliver = async (request: CompanionRequest) => {
    setPending(true);
    setFailure(null);
    try {
      const outcome = await askEvy(request);
      if (outcome.usage) setUsage(outcome.usage);
      setEvyQuota(outcome.quota);
      if (outcome.ok) await addMessage(chatId, 'assistant', encodeReply(outcome.mode, outcome.result));
      else {
        track('evy_error', { mode, error_code: outcome.error });
        setFailure({ error: outcome.error, retry: () => void deliver(request) });
      }
    } catch {
      // A local write failed (the answer arrived): say so and let it be asked again.
      setFailure({ error: 'unknown', retry: () => void deliver(request) });
    } finally {
      setPending(false);
    }
  };

  /** Saves what the person asked (`shown`, the words in their bubble) and asks Evy. */
  const ask = async (request: CompanionRequest, shown: string) => {
    if (pending) return;
    setPending(true);
    try {
      if (!(await getChat(chatId))) await startChat(chatId, mode, chatTitle(shown));
      await addMessage(chatId, 'user', shown);
      track('evy_question_asked', { mode });
    } catch {
      setPending(false);
      setFailure({ error: 'unknown', retry: () => void ask(request, shown) });
      return;
    }
    await deliver(request);
  };

  /** Answers on the phone, with no AI call: saves the question and a stored reply (`replyBody`) that is drawn from the saved story. */
  const answerLocally = async (shown: string, replyBody: string) => {
    if (pending) return;
    setPending(true);
    setFailure(null);
    try {
      if (!(await getChat(chatId))) await startChat(chatId, mode, chatTitle(shown));
      await addMessage(chatId, 'user', shown);
      await addMessage(chatId, 'assistant', replyBody);
    } catch {
      setFailure({ error: 'unknown', retry: () => void answerLocally(shown, replyBody) });
    } finally {
      setPending(false);
    }
  };

  /** Asks again: drops Evy's last reply and sends `request` (the same question) once more; the person's message stays. */
  const regenerate = async (request: CompanionRequest, replyId: string) => {
    if (pending) return;
    setPending(true);
    try {
      await removeMessage(replyId);
    } catch {
      setPending(false);
      setFailure({ error: 'unknown', retry: () => void regenerate(request, replyId) });
      return;
    }
    await deliver(request);
  };

  return { messages, pending, failure, usage, ask, answerLocally, regenerate, dismissFailure: () => setFailure(null) };
}
