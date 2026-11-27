import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { useScreenPadding } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { useNotesInbox } from '../hooks/use-notes';
import { nameOf, usePartner } from '../hooks/use-partner';
import { relativeTime } from '../lib/format';
import type { InboxNote, NoteBox } from '../lib/inbox';
import { NOTE_ROUTES } from '../lib/routes';
import { NOTES_STRINGS } from '../strings';
import { headerActionOptions } from './header-action';
import { LoveNoteCard } from './love-note-card';

const S = NOTES_STRINGS;

/** The letters box: received, sent and scheduled notes as stationery, the latest pulse, and Pulse itself. */
export function NotesInbox() {
  const theme = useTheme();
  const { paddingTop, paddingBottom, paddingLeft, paddingRight } = useScreenPadding('stack');
  const partner = usePartner();
  const { inbox, reactions, isPending, error, refetch, now } = useNotesInbox();
  const [box, setBox] = useState<NoteBox>('received');

  const write = () => router.push(NOTE_ROUTES.compose());
  const options = <Stack.Screen options={{ title: S.title, ...headerActionOptions({ icon: 'plus', tint: 'primary', accessibilityLabel: S.write, onPress: write }) }} />;

  if (isPending) {
    return (
      <>
        {options}
        <LoadingState />
      </>
    );
  }
  if (error || !inbox) {
    return (
      <>
        {options}
        <ErrorState message={S.loadError} onRetry={() => void refetch()} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  }

  const notes = inbox[box];
  const pulse = inbox.latestPulse;
  const pulseWhen = pulse ? relativeTime(pulse.deliveredAt, now) : null;
  const pulseText =
    pulse && pulseWhen && pulseWhen.unit !== 'date'
      ? S.pulse.received(partner.name, pulseWhen.unit === 'now' ? S.relative.justNow : pulseWhen.unit === 'minutes' ? S.relative.minutes(pulseWhen.value) : S.relative.hours(pulseWhen.value))
      : null;

  const header = (
    <View style={styles.header}>
      {!partner.linked && <Notice tone="info" message={S.solo(partner.name)} />}
      {pulseText && (
        <ThemedText type="special" themeColor="primary" style={styles.pulseLine}>
          {pulseText}
        </ThemedText>
      )}
      <SegmentedControl
        accessibilityLabel={S.boxesLabel}
        value={box}
        onChange={setBox}
        options={[
          { value: 'received', label: S.boxes.received, count: inbox.unreadCount || undefined },
          { value: 'sent', label: S.boxes.sent },
          { value: 'scheduled', label: S.boxes.scheduled, count: inbox.scheduled.length || undefined },
        ]}
      />
    </View>
  );

  const empty = S.empty[box];
  const renderItem = ({ item }: { item: InboxNote }) => {
    const from = nameOf(partner, item.box === 'received' ? (item.updated_by ?? partner.me) : partner.me);
    const to = item.box === 'received' ? partner.myName : partner.name;
    return <LoveNoteCard note={item} box={item.box} fromName={from} toName={to} unread={item.unread} reactions={reactions?.get(item.id)} onPress={() => router.push(NOTE_ROUTES.note(item.id))} />;
  };

  return (
    <>
      {options}
      <FlatList
        // Lazy drawing: only what's near the screen is mounted (pictures included), a batch at a time as it scrolls.
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews={process.env.EXPO_OS === 'android'}
        data={notes}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState
            illustration={<Evy pose={box === 'received' ? 'love-notes' : 'sleepy'} size={140} />}
            title={empty.title}
            message={empty.message}
            action={<Button title={S.write} icon="plus" onPress={write} />}
          />
        }
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { paddingTop, paddingBottom, paddingLeft, paddingRight }]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: {
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  pulseLine: {
    textAlign: 'center',
  },
  gap: {
    height: Spacing.three,
  },
});
