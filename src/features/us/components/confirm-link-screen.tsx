import { router, Stack, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { Screen } from '@/components/ui/screen';
import { LoadingState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import { track } from '@/lib/analytics';
import { useAppSelector } from '@/store/hooks';
import { selectDemo } from '@/store/settings-slice';
import { acceptInvite, parseInviteCode, previewInvite, type InvitePreview } from '@/features/couple';

import { useConnectionWatch, useEarlierStory, usePeopleView } from '../hooks/use-us';
import { inviteProblemFor, type InviteProblem } from '../lib/invite-problems';
import { US_STRINGS } from '../strings';
import { DemoLinkBlocked } from './demo-link-blocked';
import { BulletList } from './explain-list';
import { LinkedMoment } from './linked-moment';
import { StartFresh } from './start-fresh';

const L = US_STRINGS.link;

export type ConfirmLinkScreenProps = { code?: string; from?: string };

type Load = { state: 'loading' } | { state: 'ready'; preview: InvitePreview } | { state: 'problem'; problem: InviteProblem };

/** Back to the scanner for another code (or open it, when this screen came from a deep link). */
function scanAgain(from?: string) {
  if (router.canGoBack()) router.back();
  else router.replace(`/link?mode=scan${from ? `&from=${encodeURIComponent(from)}` : ''}` as Href);
}

/** While demo data is on, connecting is off (see DemoLinkBlocked). */
export function ConfirmLinkScreen(props: ConfirmLinkScreenProps) {
  const demo = useAppSelector(selectDemo);
  return demo ? <DemoLinkBlocked /> : <ConfirmLinkScreenInner {...props} />;
}

/**
 * "Connect with <name>?": who the scanned code is from, what will be shared and what stays private, and an explicit
 * Connect. Problems (expired, used, own code, already connected, offline, unavailable) get their own calm words.
 */
function ConfirmLinkScreenInner({ code: rawCode, from }: ConfirmLinkScreenProps) {
  useConnectionWatch();
  const people = usePeopleView();
  const earlier = useEarlierStory();
  const code = rawCode ? parseInviteCode(rawCode) : null;
  const [attempt, setAttempt] = useState(0);
  // The answer for one code and try; a new try shows loading again without a reset in the effect.
  const key = `${code ?? ''}|${attempt}`;
  const [result, setResult] = useState<{ key: string; load: Load } | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkedName, setLinkedName] = useState<string | null>(null);
  const [reconnected, setReconnected] = useState(false);
  const [, setFreshDone] = useState(0);
  const blocked = earlier.checking || earlier.pending;
  const load: Load = !code ? { state: 'problem', problem: inviteProblemFor('not_found') } : result?.key === key ? result.load : { state: 'loading' };
  const setLoad = (next: Load) => setResult({ key, load: next });

  useEffect(() => {
    if (blocked || !code) return;
    let current = true;
    const answer = (next: Load) => {
      if (current) setResult({ key, load: next });
    };
    previewInvite(code).then(
      (preview) => answer(preview ? { state: 'ready', preview } : { state: 'problem', problem: inviteProblemFor('not_found') }),
      (error: unknown) => answer({ state: 'problem', problem: inviteProblemFor(error) }),
    );
    return () => {
      current = false;
    };
  }, [code, key, blocked]);

  const connect = async (preview: InvitePreview) => {
    if (!code) return;
    setBusy(true);
    try {
      const result = await acceptInvite(code);
      track('partner_linked', { reconnected: result.reconnected });
      setReconnected(result.reconnected);
      setLinkedName(result.partner?.name || preview.displayName);
    } catch (error) {
      setLoad({ state: 'problem', problem: inviteProblemFor(error) });
    } finally {
      setBusy(false);
    }
  };

  const header = <Stack.Screen options={{ title: L.title, headerLargeTitle: false }} />;

  if (linkedName !== null) {
    return (
      <>
        <Stack.Screen options={{ title: L.title, headerBackVisible: false, gestureEnabled: false }} />
        <LinkedMoment partnerName={linkedName} from={from} reconnected={reconnected} />
      </>
    );
  }

  if (earlier.checking) {
    return (
      <>
        {header}
        <LoadingState />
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

  if (load.state === 'loading') {
    return (
      <>
        {header}
        <LoadingState accessibilityLabel={L.checking} />
      </>
    );
  }

  if (load.state === 'problem') {
    const { problem } = load;
    return (
      <>
        {header}
        <Screen contentStyle={styles.grow}>
          <EmptyState
            illustration={<Evy pose="sorry" size={130} />}
            title={problem.title}
            message={problem.message}
            action={
              problem.action === 'retry' ? (
                <Button title={L.tryAgain} variant="secondary" icon="refresh-cw" onPress={() => setAttempt((count) => count + 1)} />
              ) : problem.action === 'scan_again' ? (
                <Button title={L.scanAgain} variant="secondary" icon="scan-line" onPress={() => scanAgain(from)} />
              ) : (
                <Button title={L.done} variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
              )
            }
          />
        </Screen>
      </>
    );
  }

  const { preview } = load;
  const reconnect = preview.kind === 'reconnect';
  return (
    <>
      {header}
      <Screen
        footer={
          <View style={styles.footer}>
            <Button title={reconnect ? L.reconnect : L.connect} loading={busy} onPress={() => void connect(preview)} />
            <Button title={L.notNow} variant="ghost" disabled={busy} onPress={() => scanAgain(from)} />
          </View>
        }>
        <View style={styles.content}>
          <View style={styles.avatars} importantForAccessibility="no-hide-descendants">
            <ProfileAvatar name={people.me?.display_name ?? '?'} size={72} ring />
            <ProfileAvatar name={preview.displayName} size={72} ring style={styles.overlap} />
          </View>
          <View style={styles.heading}>
            <ThemedText type="largeTitle" style={styles.centerText} accessibilityRole="header">
              {reconnect ? L.reconnectConfirmTitle(preview.displayName) : L.confirmTitle(preview.displayName)}
            </ThemedText>
            <ThemedText type="body" themeColor="textSecondary" style={styles.centerText}>
              {reconnect ? L.reconnectIntro : L.confirmIntro}
            </ThemedText>
          </View>
          <BulletList title={L.sharedTitle} items={L.shared} icon="check" />
          <BulletList title={L.privateTitle} items={L.private} icon="lock" color="mauve" />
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
    paddingTop: Spacing.three,
  },
  avatars: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  overlap: {
    marginLeft: -Spacing.three,
  },
  heading: {
    gap: Spacing.two,
  },
  centerText: {
    textAlign: 'center',
  },
  footer: {
    gap: Spacing.one,
  },
});
