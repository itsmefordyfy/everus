import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { Radius, Spacing } from '@/constants/theme';
import { createInvite, msUntilRenewal, refreshCoupleState, useCouple, type Invite, type InviteKind } from '@/features/couple';
import { useTheme } from '@/hooks/use-theme';

import { inviteProblemFor, type InviteProblem } from '../lib/invite-problems';
import { formatCountdown } from '../lib/qr-path';
import { US_STRINGS } from '../strings';
import { QrCode } from './qr-code';

const L = US_STRINGS.link;

/** How often the phone showing its code asks whether the partner scanned it (the only way it learns). */
const POLL_MS = 3000;
const MAX_QR = 280;

export type MyCodePanelProps = {
  kind: InviteKind;
  myName: string;
  partnerName: string | null;
  /** The partner scanned and connected (first connections only; see the reconnect note below). */
  onLinked: (partnerName: string) => void;
};

/**
 * My code: a large QR of a fresh single-use invite, renewed shortly before it expires, my name under it and a calm
 * explanation. While it shows (screen in front, app active) it asks the server every few seconds whether the partner
 * scanned it, and reports the connection.
 */
export function MyCodePanel({ kind, myName, partnerName, onLinked }: MyCodePanelProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const couple = useCouple();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [invite, setInvite] = useState<Invite | null>(null);
  const [problem, setProblem] = useState<InviteProblem | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const showing = focused && active;
  // A reconnect gives the new phone the member id the couple already knows, so nothing here changes when it's used:
  // only a first connection is reported; for a reconnect the code simply stays until the owner leaves.
  const reported = useRef(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  // A fresh code while shown, and again shortly before it expires.
  useEffect(() => {
    if (!showing) return;
    let current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fetchCode = () => {
      createInvite(kind).then(
        (next) => {
          if (!current) return;
          setInvite(next);
          setProblem(null);
          timer = setTimeout(fetchCode, Math.max(5_000, msUntilRenewal(next.expiresAt)));
        },
        (error: unknown) => {
          if (current) setProblem(inviteProblemFor(error));
        },
      );
    };
    fetchCode();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [showing, kind, attempt]);

  // The countdown under the code.
  useEffect(() => {
    if (!showing) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [showing]);

  // Did they scan it? Asked every few seconds while the code shows; stops in the background or behind another screen.
  useEffect(() => {
    if (!showing || !invite || kind !== 'link') return;
    let current = true;
    const timer = setInterval(() => {
      refreshCoupleState().catch(() => null).then((state) => {
        if (!current || !state || state.status !== 'linked' || reported.current) return;
        reported.current = true;
        onLinked(state.partner?.name ?? '');
      });
    }, POLL_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [showing, invite, kind, onLinked]);

  // CoupleSync may notice first (a return to the app): the same moment.
  useEffect(() => {
    if (kind !== 'link' || reported.current || couple.status !== 'linked') return;
    reported.current = true;
    onLinked(couple.partner?.name ?? '');
  }, [couple.status, couple.partner, kind, onLinked]);

  const qrSize = Math.min(MAX_QR, width - Spacing.three * 2 - Spacing.four * 2 - Spacing.three * 2);
  const remaining = invite ? Date.parse(invite.expiresAt) - now : 0;

  if (problem) {
    return (
      <View style={styles.panel}>
        <Notice tone={problem.action === 'none' ? 'info' : 'warning'}>
          <ThemedText type="cardTitle">{problem.title}</ThemedText>
          <ThemedText type="secondary" themeColor="textSecondary">
            {problem.message}
          </ThemedText>
        </Notice>
        {problem.action !== 'none' && (
          <Button
            title={L.tryAgain}
            variant="secondary"
            icon="refresh-cw"
            onPress={() => {
              setProblem(null);
              setAttempt((count) => count + 1);
            }}
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <ThemedText type="overline" themeColor="textSecondary" style={styles.centerText}>
        {(kind === 'reconnect' ? L.reconnectLead : L.codeLead).toUpperCase()}
      </ThemedText>
      <Card shape="hero" style={styles.card}>
        <View style={[styles.qrFrame, { backgroundColor: theme.backgroundElement }]}>
          {invite && remaining > 0 ? (
            <QrCode value={invite.url} size={qrSize} accessibilityLabel={L.qrLabel} />
          ) : (
            <SkeletonBlock width={qrSize} height={qrSize} radius={Radius.medium} />
          )}
        </View>
        <ThemedText type="title" style={styles.centerText}>
          {myName}
        </ThemedText>
        <View style={styles.meta} accessibilityLiveRegion="polite">
          {invite && remaining > 0 ? (
            <>
              <Icon name="timer" size={16} color="textSecondary" />
              <ThemedText type="caption" themeColor="textSecondary" tabular>
                {L.expiresIn(formatCountdown(remaining))}
              </ThemedText>
            </>
          ) : (
            <ThemedText type="caption" themeColor="textSecondary">
              {L.renewing}
            </ThemedText>
          )}
        </View>
      </Card>
      <View style={styles.waiting}>
        <ActivityIndicator size="small" color={theme.primary} />
        <ThemedText type="label" themeColor="textSecondary">
          {L.waiting}
        </ThemedText>
      </View>
      <ThemedText type="body" themeColor="textSecondary" style={styles.centerText}>
        {kind === 'reconnect' ? L.reconnectHelp : L.codeHelp(partnerName)}
      </ThemedText>
      <ThemedText type="caption" themeColor="textTertiary" style={styles.centerText}>
        {L.oneUse}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: Spacing.three,
  },
  card: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  qrFrame: {
    padding: Spacing.two,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  centerText: {
    textAlign: 'center',
  },
});
