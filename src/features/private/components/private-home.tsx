import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChipSelect, type ChipOption } from '@/components/ui/chip-select';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { useScreenPadding } from '@/components/ui/screen';
import { ShortcutTile } from '@/components/ui/shortcut-tile';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { JournalKind } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { todayISO } from '@/lib/calendar';

import { useEntries, useMoodMonth } from '../hooks/use-journal';
import { filterEntries, groupEntriesByMonth, JOURNAL_KINDS, type KindFilter } from '../lib/entries';
import { moodSeries } from '../lib/moods';
import { PRIVATE_STRINGS } from '../strings';
import { EntryCard, KIND_ICONS } from './entry-card';
import { MoodChart } from './mood-chart';
import { MoodCheck } from './mood-check';
import { PrivacySettings } from './privacy-settings';

const S = PRIVATE_STRINGS;

const FILTERS: readonly ChipOption<KindFilter>[] = [
  { value: 'all', label: S.kindFilters.all },
  ...JOURNAL_KINDS.map((kind) => ({ value: kind, label: S.kindFilters[kind], icon: KIND_ICONS[kind] })),
];

export function newEntryHref(kind: JournalKind): Href {
  return { pathname: '/private/new', params: { kind } };
}

function entryHref(id: string): Href {
  return { pathname: '/private/[id]', params: { id } };
}

/**
 * "Just for you": what it is and isn't, today's mood, the last 30 days, ways to start writing, the lock, and every page
 * grouped by month with filters and search. A long journal stays smooth: the pages are a virtualized SectionList.
 */
export function PrivateHome() {
  const theme = useTheme();
  const padding = useScreenPadding('stack');
  const today = todayISO();
  const entries = useEntries();
  const moods = useMoodMonth(today);
  const [kind, setKind] = useState<KindFilter>('all');
  const [query, setQuery] = useState('');

  if (entries.isPending || moods.isPending) return <LoadingState />;
  if (entries.isError || moods.isError) {
    return (
      <ErrorState
        illustration={<Evy pose="sorry" size={120} />}
        onRetry={() => {
          void entries.refetch();
          void moods.refetch();
        }}
      />
    );
  }

  const all = entries.data;
  const filtered = filterEntries(all, { kind, query });
  const sections = groupEntriesByMonth(filtered);
  const todayMood = moods.data.find((row) => row.date === today) ?? null;
  const filteredOut = all.length > 0 && filtered.length === 0;

  const header = (
    <View style={styles.header}>
      <View style={styles.intro}>
        <ThemedText type="largeTitle" accessibilityRole="header">
          {S.title}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          {S.intro}
        </ThemedText>
      </View>

      <MoodCheck today={today} mood={todayMood} />
      <MoodChart series={moodSeries(moods.data, today)} />

      <View style={styles.tiles}>
        {JOURNAL_KINDS.map((option) => (
          <ShortcutTile key={option} label={S.kinds[option]} accessibilityLabel={S.writeKind[option]} icon={KIND_ICONS[option]} onPress={() => router.push(newEntryHref(option))} style={styles.tile} />
        ))}
      </View>

      <PrivacySettings />

      {all.length > 0 && (
        <View style={styles.listTools}>
          <View style={styles.listTitle}>
            <ThemedText type="section" accessibilityRole="header">
              {S.entries.title}
            </ThemedText>
            <ThemedText type="secondary" themeColor="textSecondary" tabular>
              {S.entries.count(all.length)}
            </ThemedText>
          </View>
          <TextField
            label={S.entries.searchLabel}
            labelHidden
            placeholder={S.entries.searchPlaceholder}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            autoCorrect={false}
            trailing={query ? <IconButton icon="x" background="none" color="textSecondary" accessibilityLabel={S.entries.clearSearch} onPress={() => setQuery('')} /> : undefined}
          />
          <ChipSelect options={FILTERS} value={kind} onChange={setKind} inset={0} />
        </View>
      )}
    </View>
  );

  const empty = filteredOut ? (
    <EmptyState
      icon="search"
      title={S.empty.filteredTitle}
      message={S.empty.filteredMessage}
      action={
        <Button
          title={S.empty.clearFilters}
          variant="secondary"
          onPress={() => {
            setKind('all');
            setQuery('');
          }}
        />
      }
    />
  ) : (
    <EmptyState
      illustration={<Evy pose="cheerful" size={112} />}
      title={S.empty.title}
      message={S.empty.message}
      action={<Button title={S.empty.action} icon="notebook-pen" onPress={() => router.push(newEntryHref('entry'))} />}
    />
  );

  return (
    <SectionList
      style={{ backgroundColor: theme.background }}
      sections={sections}
      keyExtractor={(item) => item.id}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      stickySectionHeadersEnabled={false}
      initialNumToRender={8}
      windowSize={9}
      contentContainerStyle={[
        styles.content,
        { paddingTop: padding.paddingTop, paddingBottom: padding.paddingBottom, paddingLeft: padding.paddingLeft, paddingRight: padding.paddingRight },
      ]}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      renderSectionHeader={({ section }) => (
        <ThemedText type="date" themeColor="textSecondary" style={styles.month} accessibilityRole="header">
          {section.title}
        </ThemedText>
      )}
      renderItem={({ item }) => <EntryCard entry={item} onPress={() => router.push(entryHref(item.id))} />}
      ItemSeparatorComponent={Separator}
    />
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: {
    gap: Spacing.four,
    paddingBottom: Spacing.two,
  },
  intro: {
    gap: Spacing.two,
  },
  tiles: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tile: {
    flex: 1,
  },
  listTools: {
    gap: Spacing.three,
  },
  listTitle: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  month: {
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
  },
  separator: {
    height: Spacing.two + Spacing.one,
  },
});
