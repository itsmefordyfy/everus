import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { ShareActions } from '@/components/ui/share-actions';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import { formatDate } from '@/lib/calendar';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { track } from '@/lib/analytics';

import { makeRecapFile, shareRecapFile, type RecapProgress, type RecapShareKind } from '../api/recap-export';
import { useRecapSource } from '../hooks/use-recap';
import { buildYearRecap, recapYears } from '../lib/year-recap';
import { RECAP_STRINGS as S } from '../strings';
import { RecapCards } from './recap-cards';

const formatDay = (day: string) => formatDate(day, { month: 'long', day: 'numeric', year: 'numeric' });

type Phase = { state: 'idle' } | { state: 'working'; kind: RecapShareKind; progress: RecapProgress } | { state: 'failed' } | { state: 'unavailable' };

/**
 * The Year in Love: a story of one calendar year built from the couple's memories, milestones and notes (counts only,
 * never what they wrote), shareable as a one-page card or as a PDF. EverUs Pro (the route is behind `PlusGate`).
 */
export function YearRecapScreen() {
  const source = useRecapSource();
  const [chosen, setChosen] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>({ state: 'idle' });
  const header = <Stack.Screen options={{ title: S.title }} />;

  const ready = source.status === 'ready' ? source : null;
  const years = ready ? recapYears(ready.input) : [];
  const year = chosen !== null && years.includes(chosen) ? chosen : (years[0] ?? new Date().getFullYear());
  const recap = ready ? buildYearRecap(ready.input, year) : null;
  const hasData = recap?.hasData ?? false;

  useEffect(() => {
    if (recap) track('year_recap_viewed', { year_has_data: hasData });
    // Once per year shown, not on every data change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, !!recap, hasData]);

  if (source.status === 'loading') {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (source.status === 'error' || !recap || !ready) {
    return (
      <>
        {header}
        <ErrorState illustration={<Evy pose="sorry" size={120} />} onRetry={source.status === 'error' ? source.retry : undefined} />
      </>
    );
  }

  const working = phase.state === 'working';
  const share = async (kind: RecapShareKind) => {
    tapFeedback();
    setPhase({ state: 'working', kind, progress: { phase: 'images', done: 0, total: 1 } });
    try {
      const uri = await makeRecapFile(kind, recap, ready.names, formatDay, (progress) => setPhase({ state: 'working', kind, progress }));
      successFeedback();
      const shown = await shareRecapFile(uri, kind);
      if (shown) track('year_recap_shared', { kind });
      setPhase(shown ? { state: 'idle' } : { state: 'unavailable' });
    } catch {
      setPhase({ state: 'failed' });
    }
  };

  const progressText = working ? (phase.progress.phase === 'printing' ? (phase.kind === 'card' ? S.share.preparingCard : S.share.preparingPdf) : S.share.preparing(phase.progress.done, phase.progress.total)) : null;
  const fraction = working ? (phase.progress.phase === 'printing' ? 1 : phase.progress.done / Math.max(1, phase.progress.total)) : 0;

  const footer = hasData ? (
    <View style={styles.footer}>
      {phase.state === 'failed' && <Notice tone="danger" message={S.share.failed} />}
      {phase.state === 'unavailable' && <Notice tone="info" message={S.share.unavailable} />}
      {progressText && (
        <View style={styles.progress} accessibilityLiveRegion="polite">
          <ProgressBar fraction={fraction} accessibilityLabel={progressText} />
          <ThemedText type="caption" themeColor="textSecondary" tabular>
            {progressText}
          </ThemedText>
        </View>
      )}
      <ShareActions
        primary={<Button title={S.share.card} icon="image" loading={working && phase.kind === 'card'} disabled={working} onPress={() => void share('card')} />}
        secondary={<Button title={S.share.pdf} icon="file-down" variant="outline" style={styles.flex} loading={working && phase.kind === 'pdf'} disabled={working} onPress={() => void share('pdf')} />}
      />
    </View>
  ) : undefined;

  return (
    <>
      {header}
      <Screen footer={footer} contentStyle={hasData ? undefined : styles.grow}>
        {years.length > 1 && <ChipSelect label={S.yearPicker} options={years.map((value) => ({ value: String(value), label: String(value) }))} value={String(year)} onChange={(value) => setChosen(Number(value))} />}

        {hasData ? (
          <>
            {recap.sparse && <Notice tone="info" message={S.sparse} />}
            <RecapCards recap={recap} names={ready.names} formatDay={formatDay} />
            <ThemedText type="caption" themeColor="textSecondary" style={styles.note}>
              {S.leftOut}
            </ThemedText>
          </>
        ) : (
          <EmptyState
            illustration={<Evy pose="memories" size={140} />}
            title={S.empty.title}
            message={S.empty.message}
            action={<Button title={S.empty.action} icon="plus" onPress={() => router.push('/memory/new')} />}
          />
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1 },
  footer: { gap: Spacing.three },
  progress: { gap: Spacing.one },
  flex: { flex: 1 },
  note: { textAlign: 'center' },
});
