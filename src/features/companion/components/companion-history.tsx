import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Evy } from '@/components/evy';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Divider } from '@/components/ui/divider';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { SwipeableRow } from '@/components/ui/swipeable-row';
import { ThemedText } from '@/components/themed-text';
import type { AiChatRow } from '@/db/schema';
import { formatDate } from '@/lib/calendar';
import { tapFeedback } from '@/lib/haptics';

import { clearHistory, removeChat } from '../api/companion-repo';
import { useRecentChats } from '../hooks/use-companion';
import { isCompanionMode } from '../lib/protocol';
import { companionStrings as strings } from '../strings';
import { MODE_ICONS } from './mode-icons';

export type CompanionHistoryProps = {
  /** The conversation on screen, marked in the list. */
  currentId: string | null;
  onOpen: (chat: AiChatRow) => void;
  onNewChat: () => void;
  /** A removed conversation, so the chat can leave it if it's the one on screen. */
  onRemoved: (id: string) => void;
};

const H = strings.history;

/**
 * Every saved conversation with Evy, newest first, drawn inside the chat sheet in place of the chat (Pawfetti's SamHistory):
 * tap to continue, swipe to remove, New chat on top. They are kept on this phone only. Under the list, What Evy sees and
 * Clear history.
 */
export function CompanionHistory({ currentId, onOpen, onNewChat, onRemoved }: CompanionHistoryProps) {
  const chats = useRecentChats();
  const [pendingRemove, setPendingRemove] = useState<AiChatRow | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

  if (chats.isPending) return <LoadingState />;
  if (chats.isError) return <ErrorState onRetry={() => void chats.refetch()} />;

  const list = chats.data ?? [];
  const newChat = (
    <Button
      title={H.newChat}
      icon="message-square-plus"
      variant="secondary"
      onPress={() => {
        tapFeedback();
        onNewChat();
      }}
    />
  );

  return (
    <>
      <Screen contentStyle={list.length === 0 ? styles.grow : undefined}>
        {list.length === 0 ? (
          <EmptyState illustration={<Evy pose="thinking" size={120} />} title={H.empty} message={H.emptyMessage} action={newChat} />
        ) : (
          <>
            {newChat}
            <Card padded={false} style={styles.list}>
              {list.map((chat, index) => {
                const mode = isCompanionMode(chat.mode) ? chat.mode : 'chat';
                return (
                  <SwipeableRow key={chat.id} onRemove={() => setPendingRemove(chat)} accessibilityLabel={`${H.remove} ${chat.title ?? ''}`}>
                    {index > 0 && <Divider inset />}
                    <ListRow
                      icon={MODE_ICONS[mode]}
                      title={chat.title ?? strings.modes[mode].title}
                      subtitle={`${strings.modes[mode].title} · ${formatDate(chat.updated_at.slice(0, 10))}`}
                      selected={chat.id === currentId}
                      onPress={() => {
                        tapFeedback();
                        onOpen(chat);
                      }}
                    />
                  </SwipeableRow>
                );
              })}
            </Card>
          </>
        )}
        <Card padded={false} style={styles.list}>
          <ListRow icon="shield" title={H.privacy} onPress={() => router.push('/companion/consent' as Href)} />
          {list.length > 0 && <Divider inset />}
          {list.length > 0 && <ListRow icon="trash-2" iconColor="danger" iconBackground="statusDangerSoft" title={strings.menuClear} onPress={() => setConfirmClear(true)} />}
        </Card>
        <ThemedText type="caption" themeColor="textSecondary" style={styles.note}>
          {H.note}
        </ThemedText>
      </Screen>

      <ConfirmationDialog
        visible={pendingRemove !== null}
        title={H.removeTitle}
        message={H.removeMessage}
        confirmLabel={H.remove}
        destructive
        onConfirm={() => {
          const chat = pendingRemove;
          setPendingRemove(null);
          if (chat) void removeChat(chat.id).then(() => onRemoved(chat.id));
        }}
        onCancel={() => setPendingRemove(null)}
      />
      <ConfirmationDialog
        visible={confirmClear}
        title={strings.clearTitle}
        message={strings.clearMessage}
        confirmLabel={strings.clearConfirm}
        destructive
        busy={busy}
        onConfirm={() => {
          setBusy(true);
          void clearHistory()
            .catch(() => undefined)
            .finally(() => {
              setBusy(false);
              setConfirmClear(false);
              if (currentId) onRemoved(currentId);
            });
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  grow: {
    flexGrow: 1,
  },
  list: {
    overflow: 'hidden',
  },
  note: {
    textAlign: 'center',
  },
});
