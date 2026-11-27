import { router, Stack, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { selectDemo } from '@/store/settings-slice';
import { parseInviteCode, useCouple, type InviteKind } from '@/features/couple';

import { useConnectionWatch, useEarlierStory, usePeopleView } from '../hooks/use-us';
import { US_STRINGS } from '../strings';
import { DemoLinkBlocked } from './demo-link-blocked';
import { leaveLink, LinkedMoment } from './linked-moment';
import { MyCodePanel } from './my-code-panel';
import { ScanPanel } from './scan-panel';
import { StartFresh } from './start-fresh';

const L = US_STRINGS.link;

export type LinkMode = 'code' | 'scan';

export type LinkScreenProps = {
  /** Which side opens first (onboarding's "Show my code" or "Scan their code"). */
  mode?: LinkMode;
  /** `reconnect` (Us → Partner): a code for the partner's new phone; only My code. */
  kind?: InviteKind;
  /** 'onboarding' returns there when connected. */
  from?: string;
  /** A code from the deep link `everus:///link?invite=…`: straight to "Connect with …?". */
  invite?: string;
  /** Onboarding's "I'm on a new phone": says how to get the story back (the partner's Reconnect code). */
  newPhone?: boolean;
};

/** The confirm screen's address for a code. */
export function confirmHref(code: string, from?: string): Href {
  return `/link/confirm?code=${code}${from ? `&from=${encodeURIComponent(from)}` : ''}` as Href;
}

/** While demo data is on, connecting is off (see DemoLinkBlocked). */
export function LinkScreen(props: LinkScreenProps) {
  const demo = useAppSelector(selectDemo);
  return demo ? <DemoLinkBlocked /> : <LinkScreenInner {...props} />;
}

/**
 * Connect: one screen with My code (a QR the partner scans) and Scan their code (the camera), either partner can do
 * either side. Before any code is shown or accepted, a phone holding an earlier connection's story is asked to start a
 * new story (never sent to a new partner).
 */
function LinkScreenInner({ mode = 'code', kind = 'link', from, invite, newPhone = false }: LinkScreenProps) {
  useConnectionWatch();
  const couple = useCouple();
  const people = usePeopleView();
  const earlier = useEarlierStory();
  const [tab, setTab] = useState<LinkMode>(kind === 'reconnect' ? 'code' : mode);
  const [linkedName, setLinkedName] = useState<string | null>(null);
  // "Start fresh" clears a key-value flag, which nothing else re-renders for.
  const [, setFreshDone] = useState(0);
  const inviteCode = invite ? parseInviteCode(invite) : null;
  const title = kind === 'reconnect' ? L.reconnectTitle : L.title;

  // The deep link carries a code: the confirm screen takes over (it runs the same earlier-story check first).
  useEffect(() => {
    if (inviteCode) router.replace(confirmHref(inviteCode, from));
  }, [inviteCode, from]);

  const header = <Stack.Screen options={{ title, headerLargeTitle: false }} />;

  if (linkedName !== null) {
    return (
      <>
        <Stack.Screen options={{ title, headerBackVisible: false, gestureEnabled: false }} />
        <LinkedMoment partnerName={linkedName || (people.partnerName ?? '')} from={from} />
      </>
    );
  }

  if (inviteCode || earlier.checking || people.loading) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }

  if (people.error) {
    return (
      <>
        {header}
        <ErrorState onRetry={people.refetch} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  }

  if (kind === 'link' && couple.status === 'linked') {
    return (
      <>
        {header}
        <Screen contentStyle={styles.grow}>
          <EmptyState
            illustration={<Evy pose="hero" size={140} />}
            title={L.alreadyTitle(people.partnerName ?? couple.partner?.name ?? '')}
            message={L.alreadyMessage}
            action={<Button title={L.done} onPress={() => leaveLink(from)} />}
          />
        </Screen>
      </>
    );
  }

  if (earlier.pending) {
    return (
      <>
        {header}
        <StartFresh onDone={() => setFreshDone((count) => count + 1)} />
      </>
    );
  }

  return (
    <>
      {header}
      <Screen>
        <View style={styles.content}>
          {kind === 'link' && (
            <SegmentedControl
              accessibilityLabel={L.modeLabel}
              value={tab}
              onChange={setTab}
              options={[
                { value: 'code', label: L.modes.code, icon: 'qr-code' },
                { value: 'scan', label: L.modes.scan, icon: 'scan-line' },
              ]}
            />
          )}
          {newPhone && <Notice tone="info" message={L.newPhone} />}
          {tab === 'code' ? (
            <MyCodePanel kind={kind} myName={people.me?.display_name ?? ''} partnerName={people.partnerName} onLinked={(name) => setLinkedName(name)} />
          ) : (
            <ScanPanel onCode={(code) => router.push(confirmHref(code, from))} />
          )}
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  grow: {
    flexGrow: 1,
  },
  content: {
    gap: Spacing.four,
  },
});
