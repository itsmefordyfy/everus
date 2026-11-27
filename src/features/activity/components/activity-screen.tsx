import { router, Stack, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import type { IconName } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SettingsGroup } from '@/components/ui/settings-group';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/calendar';
import { tapFeedback } from '@/lib/haptics';
import { localDay } from '@/lib/dates';

import { markSeen, readSeenAt, useActivity } from '../hooks/use-activity';
import { timeAgo, type FeedItem, type FeedKind } from '../lib/feed';
import { ACTIVITY_STRINGS as S } from '../strings';

const ICONS: Record<FeedKind, IconName> = {
  note: 'mail',
  pulse: 'heart',
  reaction: 'hand-heart',
  memory: 'image',
  plan: 'calendar-plus',
  capsule: 'hourglass',
  question: 'message-circle-heart',
};

function hrefOf(item: FeedItem): Href {
  const id = item.id ? encodeURIComponent(item.id) : '';
  switch (item.kind) {
    case 'note':
    case 'reaction':
      return `/notes/${id}` as Href;
    case 'pulse':
      return '/notes' as Href;
    case 'memory':
      return `/memory/${id}` as Href;
    case 'plan':
      return `/plan/${id}` as Href;
    case 'capsule':
      return `/capsules/${id}` as Href;
    case 'question':
      return '/connect/question' as Href;
  }
}

/**
 * The notifications center (owner, 2026-11-23: Home's top button, which opened Milestones, becomes this): what your partner
 * sent and did lately, newest first, with what is new since you last looked marked with a dot, and a way on to the
 * milestones. Everything is read from this phone; leaving the screen marks it all as seen.
 */
export function ActivityScreen() {
  const theme = useTheme();
  const activity = useActivity();
  // What counts as new is fixed when the screen opens, so the dots stay while it is open (looking marks things seen for next time).
  const [seenAtOpen] = useState(readSeenAt);
  useEffect(() => {
    if (!activity.loading && !activity.error) markSeen();
  }, [activity.loading, activity.error]);

  const header = <Stack.Screen options={{ title: S.title }} />;
  if (activity.loading)
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  if (activity.error)
    return (
      <>
        {header}
        <ErrorState onRetry={activity.refetch} illustration={<Evy pose="surprised" size={120} />} />
      </>
    );

  const open = (item: FeedItem) => {
    tapFeedback();
    router.push(hrefOf(item));
  };
  const formatDay = (date: Date) => formatDate(localDay(date), { month: 'short' });

  return (
    <>
      {header}
      <Screen contentStyle={activity.items.length === 0 ? styles.grow : undefined}>
        <SettingsGroup title={S.comingUp}>
          <ListRow icon="calendar-heart" title={S.allMilestones} onPress={() => router.push('/milestones' as Href)} />
        </SettingsGroup>

        {activity.items.length === 0 ? (
          <EmptyState
            illustration={<Evy pose="sleepy" size={120} />}
            title={S.empty.title}
            message={activity.linked ? S.empty.message : S.solo}
            action={activity.linked ? undefined : <Button title="Connect" icon="qr-code" onPress={() => router.push('/link' as Href)} />}
          />
        ) : (
          <SettingsGroup title={S.recent}>
            {activity.items.map((item) => {
              const isNew = item.at > seenAtOpen;
              return (
                <ListRow
                  key={item.key}
                  icon={ICONS[item.kind]}
                  title={item.text}
                  titleLines={2}
                  subtitle={timeAgo(item.at, activity.now, formatDay)}
                  onPress={() => open(item)}
                  accessibilityLabel={`${isNew ? `${S.new}. ` : ''}${item.text}. ${timeAgo(item.at, activity.now, formatDay)}`}
                  trailing={isNew ? <View style={[styles.dot, { backgroundColor: theme.primary }]} accessibilityElementsHidden importantForAccessibility="no" /> : undefined}
                />
              );
            })}
          </SettingsGroup>
        )}
        <ThemedText type="caption" themeColor="textTertiary" style={styles.footnote}>
          {S.markedRead}
        </ThemedText>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1 },
  dot: { width: 10, height: 10, borderRadius: Radius.pill },
  footnote: { textAlign: 'center', paddingVertical: Spacing.two },
});
