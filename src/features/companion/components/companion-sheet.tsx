import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HeaderCloseButton } from '@/components/header-close-button';
import { HeaderIconButton } from '@/components/header-icon-button';
import { ThemedText } from '@/components/themed-text';
import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { HeaderControl } from '@/components/ui/header-control';
import { LoadingState } from '@/components/ui/state-view';
import { MinTouchSize, Spacing } from '@/constants/theme';
import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { newId } from '@/lib/id';

import { listChats, listMessages } from '../api/companion-repo';
import type { CompanionMode } from '../lib/protocol';
import { isCompanionMode } from '../lib/protocol';
import { companionStrings as strings } from '../strings';
import { ChatScreen } from './chat-screen';
import { CompanionHistory } from './companion-history';

export type CompanionSheetProps = {
  /** A mode to start in (a link from Connect or Home); the free chat when left out. */
  mode?: string;
  /** A saved conversation to reopen. */
  chat?: string;
};

type Selection = { mode: CompanionMode; chatId: string };

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Ask Evy, opening straight into the chat as a sheet over whatever the person was doing (Pawfetti's Sam). Opening it picks
 * up the last free conversation (or starts one); History and New chat are in the header, and History draws the saved chats
 * in place of the chat inside the same sheet, so there is one way out. A mode's own conversation is chosen from the
 * welcome's chips, or by a link (`?mode=`); a saved one by `?chat=`.
 */
export function CompanionSheet({ mode: modeParam, chat: chatParam }: CompanionSheetProps) {
  const requested: Selection | null = typeof chatParam === 'string' && chatParam ? { mode: isCompanionMode(modeParam) ? modeParam : 'chat', chatId: chatParam } : isCompanionMode(modeParam) && modeParam !== 'chat' ? { mode: modeParam, chatId: newId() } : null;
  // The chat is not picked until the saved ones are known, so it can't start beside one it should have continued.
  const [selection, setSelection] = useState<Selection | null>(requested);
  const [showHistory, setShowHistory] = useState(false);
  const current = useDbQuery(queryKeys.aiMessages(selection?.chatId ?? 'none'), (db) => listMessages(selection?.chatId ?? 'none', db), { enabled: selection !== null });

  useEffect(() => {
    if (selection) return;
    let active = true;
    void listChats()
      .then((chats) => {
        const last = chats.find((chat) => chat.mode === 'chat');
        if (active) setSelection({ mode: 'chat', chatId: last?.id ?? newId() });
      })
      .catch(() => active && setSelection({ mode: 'chat', chatId: newId() }));
    return () => {
      active = false;
    };
  }, [selection]);

  const startNew = () => {
    setSelection({ mode: 'chat', chatId: newId() });
    setShowHistory(false);
  };

  const hasMessages = (current.data?.length ?? 0) > 0;
  const subtitle = selection && selection.mode !== 'chat' ? strings.modes[selection.mode].title : null;

  // Both buttons share one header slot, so they sit a small gap apart (as two items they spread far apart).
  const count = hasMessages ? 2 : 1;
  const buttons = (
    <View style={[styles.actions, { width: count * MinTouchSize + (count - 1) * Spacing.two }]}>
      <GlassIconButton icon="history" accessibilityLabel={strings.history.button} onPress={() => setShowHistory(true)} />
      {hasMessages && <GlassIconButton icon="message-square-plus" accessibilityLabel={strings.history.newChat} onPress={startNew} style={styles.second} />}
    </View>
  );
  const left = showHistory ? <HeaderIconButton icon="arrow-left" accessibilityLabel={strings.history.back} onPress={() => setShowHistory(false)} /> : <HeaderCloseButton onPress={close} />;
  const ios = process.env.EXPO_OS === 'ios';
  const header = (
    <Stack.Screen
      options={{
        title: strings.title,
        headerTitle: () => (
          <View style={styles.title} accessible accessibilityRole="header" accessibilityLabel={subtitle ? `${strings.title}, ${subtitle}` : strings.title}>
            <ThemedText type="cardTitle" numberOfLines={1}>
              {strings.title}
            </ThemedText>
            {subtitle && (
              <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                {subtitle}
              </ThemedText>
            )}
          </View>
        ),
        headerBackVisible: false,
        // iOS 26 wraps bar buttons in its own glass; each button brings its own circle, so the shared one is hidden.
        ...(ios
          ? {
              unstable_headerLeftItems: () => [{ type: 'custom' as const, element: left, hidesSharedBackground: true }],
              unstable_headerRightItems: () => (showHistory ? [] : [{ type: 'custom' as const, element: buttons, hidesSharedBackground: true }]),
            }
          : { headerLeft: () => left, headerRight: () => (showHistory ? null : <HeaderControl>{buttons}</HeaderControl>) }),
      }}
    />
  );

  if (!selection) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }

  if (showHistory) {
    return (
      <>
        {header}
        <CompanionHistory
          currentId={selection.chatId}
          onNewChat={startNew}
          onOpen={(chat) => {
            setShowHistory(false);
            if (chat.id !== selection.chatId) setSelection({ mode: isCompanionMode(chat.mode) ? chat.mode : 'chat', chatId: chat.id });
          }}
          onRemoved={(id) => {
            if (id === selection.chatId) setSelection({ mode: 'chat', chatId: newId() });
          }}
        />
      </>
    );
  }

  return (
    <>
      {header}
      <ChatScreen key={selection.chatId} mode={selection.mode} chatId={selection.chatId} onPickMode={(mode) => setSelection({ mode, chatId: newId() })} />
    </>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
  },
  second: {
    marginLeft: Spacing.two,
  },
  title: {
    alignItems: 'center',
  },
});
