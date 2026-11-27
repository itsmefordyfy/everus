import { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View, type HostInstance, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { useKeyboardOverlap } from '@/components/ui/use-keyboard-overlap';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useTheme } from '@/hooks/use-theme';

import { journalEntries, journalEntry } from '../api/companion-repo';
import { useCompanionAccess, useEvyChat, useMyName } from '../hooks/use-companion';
import { readChatContext } from '../api/chat-context';
import { useEvyQuota } from '../hooks/use-evy-quota';
import { accessFromError } from '../lib/access';
import { chatTurns, decodeReply, lastExchange, type ChatMessage } from '../lib/history';
import { decodeLookup, encodeLookup, isLookupRequest, parseLookup } from '../lib/memory-lookup';
import { AI_FREE_MESSAGE_LIMIT, CONVERSATION_ID, freeMessagesLeft, type CompanionMode, type CompanionRequest } from '../lib/protocol';
import { journalAttachment } from '../lib/request-builders';
import { companionStrings as strings } from '../strings';
import { ChatComposer } from './chat-composer';
import { ChatError } from './chat-error';
import { CompanionUnavailable } from './companion-unavailable';
import { EvyWelcome } from './evy-welcome';
import { FreeMessagesLeft } from './free-messages-left';
import { FreeSpentBar } from './free-spent-bar';
import { MemoryLookupResult } from './memory-lookup-result';
import { EvyBubble, UserBubble } from './message-bubble';
import { ModeForm, type StructuredMode } from './mode-form';
import { ResultView } from './result-view';
import { TypingIndicator } from './typing-indicator';

export type ChatScreenProps = {
  mode: CompanionMode;
  /** The conversation's id: a saved one to reopen, or a new one made when the screen opened. */
  chatId: string;
  /** From the welcome's chips: leaves this empty chat for another mode's own conversation. */
  onPickMode: (mode: CompanionMode) => void;
};

type Attached = { id: string; title: string };

/** Within this far of the end, the person counts as reading the newest message (so new ones scroll into view). */
const NEAR_END = 120;

/**
 * One conversation with Evy, laid out and behaving like Pawfetti's Sam chat. The free chat opens on a welcome (Evy says
 * hi, questions to start with, the other things she can do) and has the message box pinned under the list; every other
 * mode asks through its own short form under Evy's opening line, and her answer comes back as cards. A new reply is shown
 * from its first line, reading older messages is never interrupted, and the latest chat reply can be asked again.
 */
export function ChatScreen({ mode, chatId, onPickMode }: ChatScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { access, partnerName, pro } = useCompanionAccess(mode);
  // Without Pro: how many of the 3 free messages are left (null for Pro, or until the server has said).
  const quota = useEvyQuota(pro);
  const freeLeft = mode === 'chat' ? freeMessagesLeft(quota) : null;
  const outOfFree = freeLeft === 0;
  const name = useMyName();
  const chat = useEvyChat(mode, chatId);
  const root = useRef<HostInstance>(null);
  const list = useRef<FlatList<ChatMessage>>(null);
  // The free chat's box is pinned under the list, so it is lifted clear of the keyboard on both platforms.
  const keyboard = useKeyboardOverlap(root, { ios: mode === 'chat', reachesBottom: true });
  const [formOpen, setFormOpen] = useState(true);
  const [attached, setAttached] = useState<Attached | null>(null);
  const [attachStep, setAttachStep] = useState<'closed' | 'pick'>('closed');
  const entries = useDbQuery(queryKeys.table('journal_entries', 'evy-attach'), (db) => journalEntries(db), { enabled: attachStep !== 'closed' });

  const messages = chat.messages.data ?? [];
  const busy = chat.pending;
  const blocked = chat.failure ? accessFromError(chat.failure.error) : null;
  // Out of free messages (said by the server's last answer, or a refused send): the box gives way to the limit card.
  const freeUsedUp = outOfFree || blocked === 'free_limit';
  const structured = mode !== 'chat';

  // Whether the person is at the end of the chat: new content scrolls into view only then, so reading older messages is
  // never interrupted; sending a message always goes to the end. A new reply is shown from its first line.
  const placed = useRef(false);
  const atEnd = useRef(true);
  const showReply = useRef<number | null>(null);
  const lastId = messages.at(-1)?.id;
  const lastIsReply = messages.at(-1)?.role === 'assistant';
  const lastIndex = messages.length - 1;
  useEffect(() => {
    if (lastIsReply && placed.current) showReply.current = lastIndex;
  }, [lastId, lastIsReply, lastIndex]);

  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    atEnd.current = nativeEvent.contentSize.height - (nativeEvent.contentOffset.y + nativeEvent.layoutMeasurement.height) < NEAR_END;
  };
  const followContent = () => {
    const index = showReply.current;
    if (!atEnd.current) {
      showReply.current = null;
      return;
    }
    if (index !== null) {
      showReply.current = null;
      list.current?.scrollToIndex({ index, viewPosition: 0, animated: true });
      return;
    }
    list.current?.scrollToEnd({ animated: true });
  };

  const submit = (request: CompanionRequest, shown: string) => {
    setFormOpen(false);
    atEnd.current = true;
    void chat.ask(request, shown);
  };

  // The chat's own id goes with each message: a Free message is counted under it, so asking again never counts twice.
  const conversation = CONVERSATION_ID.test(chatId) ? { conversationId: chatId } : {};

  const sendChat = async (text: string) => {
    atEnd.current = true;
    // "Pull up the photos from Boracay last year": answered from the saved story on this phone, no AI call.
    if (!attached && isLookupRequest(text)) {
      void chat.answerLocally(text, encodeLookup(parseLookup(text, new Date())));
      return;
    }
    let attachment;
    if (attached) {
      // Read at send time and sent once: the entry never stays attached to the conversation.
      const entry = await journalEntry(attached.id);
      attachment = entry ? (journalAttachment(entry) ?? undefined) : undefined;
      setAttached(null);
    }
    // What Evy may know about the couple (shared items and dates only), read now so "this weekend" and "soon" are right.
    const context = await readChatContext();
    const request: CompanionRequest = { mode: 'chat', messages: chatTurns(messages, text), ...(attachment ? { attachment } : {}), ...(context ? { context } : {}), ...conversation };
    void chat.ask(request, text);
  };

  // Asking again: the latest chat reply is dropped and its question is sent once more (a follow-up, nothing attached).
  const regenerate = async () => {
    const last = lastExchange(messages);
    if (!last) return;
    atEnd.current = true;
    const context = await readChatContext();
    const request: CompanionRequest = { mode: 'chat', messages: chatTurns(last.before, last.question.body), ...(context ? { context } : {}), ...conversation };
    void chat.regenerate(request, last.reply.id);
  };

  if (access !== 'ready') {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <CompanionUnavailable reason={access} />
      </View>
    );
  }
  if (chat.messages.isPending) return <LoadingState />;
  if (chat.messages.isError) return <ErrorState onRetry={() => void chat.messages.refetch()} />;

  const showForm = structured && !busy && !blocked && (messages.length === 0 || formOpen);
  const bottomInset = keyboard > 0 ? Spacing.two : insets.bottom + Spacing.two;

  const renderItem = ({ item }: { item: ChatMessage }) => {
    if (item.role === 'user') return <UserBubble text={item.body} />;
    const lookup = decodeLookup(item.body);
    if (lookup) {
      return (
        <EvyBubble wide>
          <MemoryLookupResult lookup={lookup} />
        </EvyBubble>
      );
    }
    const reply = decodeReply(item.body);
    if (!reply) return null;
    const isChat = reply.mode === 'chat';
    return (
      <EvyBubble wide={!isChat} plain={isChat}>
        <ResultView mode={reply.mode} result={reply.result} messageId={item.id} onRetry={isChat && item.id === lastId && !busy ? regenerate : undefined} />
      </EvyBubble>
    );
  };

  // Why Evy couldn't answer, with one way forward; a closed door (no plan, fair use) is its own state.
  const status = (
    <View style={styles.footer}>
      {busy && <TypingIndicator />}
      {chat.failure &&
        blocked !== 'free_limit' &&
        (blocked ? (
          <CompanionUnavailable reason={blocked} compact />
        ) : (
          <ChatError message={strings.errors[chat.failure.error as keyof typeof strings.errors] ?? strings.errors.unknown} actionLabel={strings.errors.retry} onAction={chat.failure.retry} />
        ))}
      {showForm && <ModeForm mode={mode as StructuredMode} onSubmit={submit} busy={busy} partnerName={partnerName} />}
      {structured && !showForm && !busy && !chat.failure && messages.length > 0 && <Button title={strings.form.again} variant="secondary" icon="sparkles" onPress={() => setFormOpen(true)} />}
      {structured && <ThemedText type="caption" themeColor="textTertiary" style={styles.footnote}>{strings.footnote}</ThemedText>}
    </View>
  );

  const welcome = !structured && messages.length === 0;

  return (
    <View ref={root} style={[styles.root, { backgroundColor: theme.background, paddingBottom: keyboard, paddingLeft: insets.left, paddingRight: insets.right }]}>
      {welcome ? (
        <FlatList
          data={[]}
          renderItem={() => null}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={styles.content}
          ListHeaderComponent={<EvyWelcome name={name} onPick={(text) => void sendChat(text)} onPickMode={onPickMode} disabled={busy} />}
          ListFooterComponent={status}
        />
      ) : (
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          extraData={busy}
          ListHeaderComponent={
            structured ? (
              <EvyBubble>
                <ThemedText>{strings.intro[mode]}</ThemedText>
              </EvyBubble>
            ) : undefined
          }
          ListFooterComponent={status}
          contentContainerStyle={[styles.content, { paddingBottom: structured ? insets.bottom + Spacing.five : Spacing.three }]}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          // iOS: the structured modes' form fields scroll clear of the keyboard; the free chat lifts its box instead.
          automaticallyAdjustKeyboardInsets={structured}
          onContentSizeChange={followContent}
          onScroll={onScroll}
          scrollEventThrottle={100}
          // A reply further down than the list has measured yet: go to where it should be, then once more.
          onScrollToIndexFailed={({ index, averageItemLength }) => {
            list.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
            setTimeout(() => list.current?.scrollToIndex({ index, viewPosition: 0, animated: true }), 100);
          }}
          initialNumToRender={12}
          windowSize={11}
          // A restored chat opens on its latest message, and the keyboard shrinking the list keeps it in view.
          onLayout={() => {
            if (!placed.current || keyboard > 0) list.current?.scrollToEnd({ animated: false });
            placed.current = true;
          }}
        />
      )}
      {/* Out of free messages: no box to type in; the bar stands where it was, with the way to Pro. */}
      {!structured && freeUsedUp && <FreeSpentBar limit={quota?.plan === 'free' ? quota.limit : AI_FREE_MESSAGE_LIMIT} bottomInset={bottomInset} />}
      {!structured && !blocked && !freeUsedUp && freeLeft !== null && <FreeMessagesLeft left={freeLeft} limit={quota?.plan === 'free' ? quota.limit : AI_FREE_MESSAGE_LIMIT} />}
      {!structured && !blocked && !freeUsedUp && (
        <ChatComposer
          busy={busy}
          bottomInset={bottomInset}
          onSend={(text) => void sendChat(text)}
          attachedTitle={attached?.title ?? null}
          onAttach={() => setAttachStep('pick')}
          onRemoveAttachment={() => setAttached(null)}
          footnote={strings.footnote}
        />
      )}

      <ActionSheet
        visible={attachStep === 'pick'}
        title={(entries.data ?? []).length ? strings.attach.pick : strings.attach.none}
        options={(entries.data ?? []).map((entry) => {
          const title = entry.title?.trim() || entry.body?.trim().slice(0, 40) || strings.attach.untitled;
          return { label: title, icon: 'notebook-pen' as const, onPress: () => setAttached({ id: entry.id, title }) };
        })}
        onClose={() => setAttachStep('closed')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    gap: Spacing.four,
    padding: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  footer: {
    gap: Spacing.three,
  },
  footnote: {
    textAlign: 'center',
  },
});
