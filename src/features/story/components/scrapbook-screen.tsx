import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { DateField } from '@/components/ui/date-field';
import { FormSection } from '@/components/ui/form-section';
import { Notice } from '@/components/ui/notice';
import { OptionList } from '@/components/ui/option-list';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import { useMyMemberId } from '@/features/couple';
import { todayISO } from '@/lib/calendar';
import { successFeedback, tapFeedback } from '@/lib/haptics';

import { makeScrapbookPdf, shareScrapbook, type ScrapbookProgress } from '../api/scrapbook-export';
import { useAlbumSummaries, useMemorySummaries } from '../hooks/use-story';
import { chooseLayout, pageCount, selectScrapbookMemories, type ScrapbookLayout, type ScrapbookSelection } from '../lib/scrapbook';
import { sheetHeaderOptions } from '../navigation';
import { STORY_STRINGS } from '../strings';

type Which = ScrapbookSelection['kind'];

const WHICH_OPTIONS = [
  { value: 'all', title: STORY_STRINGS.scrapbook.all, icon: 'book-open' },
  { value: 'favorites', title: STORY_STRINGS.scrapbook.favorites, icon: 'heart' },
  { value: 'album', title: STORY_STRINGS.scrapbook.album, icon: 'album' },
  { value: 'range', title: STORY_STRINGS.scrapbook.range, icon: 'calendar-days' },
] as const;

const LAYOUTS = [
  { value: 'single', label: STORY_STRINGS.scrapbook.single },
  { value: 'two-up', label: STORY_STRINGS.scrapbook.twoUp },
] as const;

type Phase = { state: 'idle' } | { state: 'working'; progress: ScrapbookProgress } | { state: 'ready'; uri: string } | { state: 'failed' };

/**
 * The scrapbook export: pick the memories (all, favorites, an album or a stretch of time) and the layout, then a PDF is
 * laid out from them (cover with the couple's names and start date, a page per memory or two to a page) and shared.
 */
export function ScrapbookScreen() {
  const memories = useMemorySummaries();
  const albums = useAlbumSummaries();
  const me = useMyMemberId();
  const [which, setWhich] = useState<Which>('all');
  const [albumId, setAlbumId] = useState<string | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [layout, setLayout] = useState<ScrapbookLayout | null>(null);
  const [phase, setPhase] = useState<Phase>({ state: 'idle' });

  const header = <Stack.Screen options={sheetHeaderOptions(STORY_STRINGS.scrapbook.title, () => router.back())} />;
  if (memories.isPending || albums.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (memories.isError || albums.isError) {
    return (
      <>
        {header}
        <ErrorState
          illustration={<Evy pose="sorry" size={120} />}
          onRetry={() => {
            void memories.refetch();
            void albums.refetch();
          }}
        />
      </>
    );
  }

  const all = memories.data;
  const oldest = all.length ? all[all.length - 1].happenedOn : todayISO();
  const album = albums.data.find((item) => item.id === albumId) ?? albums.data[0] ?? null;
  const selection: ScrapbookSelection =
    which === 'album' ? { kind: 'album', memoryIds: album?.memoryIds ?? [] } : which === 'range' ? { kind: 'range', from: from ?? oldest, to: to ?? todayISO() } : { kind: which };
  const chosen = selectScrapbookMemories(all, selection);
  const effectiveLayout = layout ?? chooseLayout('auto', chosen.length);
  const working = phase.state === 'working';

  const make = async () => {
    tapFeedback();
    setPhase({ state: 'working', progress: { phase: 'images', done: 0, total: 1 } });
    try {
      const uri = await makeScrapbookPdf(chosen, effectiveLayout, me, (progress) => setPhase({ state: 'working', progress }));
      setPhase({ state: 'ready', uri });
      successFeedback();
      await shareScrapbook(uri);
    } catch {
      setPhase((current) => (current.state === 'ready' ? current : { state: 'failed' }));
    }
  };

  const progressText =
    phase.state === 'working' ? (phase.progress.phase === 'printing' ? STORY_STRINGS.scrapbook.printing : STORY_STRINGS.scrapbook.preparing(phase.progress.done, phase.progress.total)) : null;
  const fraction = phase.state === 'working' ? (phase.progress.phase === 'printing' ? 1 : phase.progress.done / Math.max(1, phase.progress.total)) : 0;

  return (
    <>
      {header}
      <Screen
        footer={
          <View style={styles.footer}>
            {phase.state === 'failed' && <Notice tone="danger" message={STORY_STRINGS.scrapbook.failed} />}
            {phase.state === 'ready' && (
              <Notice tone="success">
                <View style={styles.ready}>
                  <ThemedText type="secondary">{STORY_STRINGS.scrapbook.ready}</ThemedText>
                  <Button title={STORY_STRINGS.scrapbook.shareAgain} icon="share" size="small" variant="ghost" onPress={() => void shareScrapbook(phase.uri).catch(() => setPhase({ state: 'failed' }))} />
                </View>
              </Notice>
            )}
            {progressText && (
              <View style={styles.progress} accessibilityLiveRegion="polite">
                <ProgressBar fraction={fraction} accessibilityLabel={progressText} />
                <ThemedText type="caption" themeColor="textSecondary" tabular>
                  {progressText}
                </ThemedText>
              </View>
            )}
            <Button title={STORY_STRINGS.scrapbook.make} icon="book-open" loading={working} disabled={chosen.length === 0} onPress={() => void make()} />
          </View>
        }>
        <ThemedText type="body" themeColor="textSecondary">
          {STORY_STRINGS.scrapbook.intro}
        </ThemedText>

        <OptionList title={STORY_STRINGS.scrapbook.which} options={WHICH_OPTIONS} value={which} onChange={setWhich} />

        {which === 'album' && albums.data.length > 0 && (
          <FormSection title={STORY_STRINGS.scrapbook.chooseAlbum}>
            <ChipSelect wrap options={albums.data.map((item) => ({ value: item.id, label: item.title }))} value={album?.id ?? null} onChange={setAlbumId} />
          </FormSection>
        )}
        {which === 'album' && albums.data.length === 0 && <Notice tone="info" message={STORY_STRINGS.empty.albumsTitle} />}

        {which === 'range' && (
          <FormSection title={STORY_STRINGS.scrapbook.range}>
            <View style={styles.range}>
              <DateField label={STORY_STRINGS.scrapbook.from} placeholder={oldest} value={from ?? oldest} onChange={setFrom} maximumDate={todayISO()} compact style={styles.flex} />
              <DateField label={STORY_STRINGS.scrapbook.to} placeholder={todayISO()} value={to ?? todayISO()} onChange={setTo} maximumDate={todayISO()} compact style={styles.flex} />
            </View>
          </FormSection>
        )}

        <FormSection title={STORY_STRINGS.scrapbook.layout}>
          <SegmentedControl options={LAYOUTS} value={effectiveLayout} onChange={setLayout} accessibilityLabel={STORY_STRINGS.scrapbook.layout} />
          <ThemedText type="secondary" themeColor={chosen.length ? 'textSecondary' : 'danger'} tabular>
            {chosen.length ? STORY_STRINGS.scrapbook.summary(chosen.length, pageCount(effectiveLayout, chosen.length)) : STORY_STRINGS.scrapbook.nothing}
          </ThemedText>
        </FormSection>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  footer: {
    gap: Spacing.two,
  },
  ready: {
    gap: Spacing.one,
    alignItems: 'flex-start',
  },
  progress: {
    gap: Spacing.one,
  },
  range: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
