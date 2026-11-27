import { router, Stack, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SettingsGroup } from '@/components/ui/settings-group';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import { useCouple } from '@/features/couple';
import { formatDate } from '@/lib/calendar';
import { tapFeedback } from '@/lib/haptics';

import { useConnectedSince, useConnectionWatch, usePeopleView } from '../hooks/use-us';
import { US_STRINGS } from '../strings';
import { PersonAvatar } from './person-avatar';

const P = US_STRINGS.partner;

/** Partner: the connection's state. Alone: an invitation to connect. Connected: the two of you, reconnect and unlink. */
export function PartnerScreen() {
  useConnectionWatch();
  const couple = useCouple();
  const people = usePeopleView();
  const since = useConnectedSince();
  const header = <Stack.Screen options={{ title: P.title }} />;

  if (people.loading)
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  if (people.error)
    return (
      <>
        {header}
        <ErrorState onRetry={people.refetch} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );

  if (couple.status !== 'linked') {
    return (
      <>
        {header}
        <Screen contentStyle={styles.grow}>
          <EmptyState
            illustration={<Evy pose={couple.status === 'unknown' ? 'sleepy' : 'happy'} size={150} />}
            title={couple.status === 'unknown' ? P.unknownTitle : people.partnerName ? P.soloHint(people.partnerName) : P.soloTitle}
            message={P.soloMessage}
            action={
              <Button
                title={P.connect}
                icon="qr-code"
                onPress={() => {
                  tapFeedback();
                  router.push('/link' as Href);
                }}
              />
            }
          />
        </Screen>
      </>
    );
  }

  const partnerName = people.partnerName ?? couple.partner?.name ?? '';
  return (
    <>
      {header}
      <Screen>
        <View style={styles.page}>
          <Card shape="hero" style={styles.hero}>
            <View style={styles.avatars} importantForAccessibility="no-hide-descendants">
              <PersonAvatar person={people.me} size={72} ring />
              <PersonAvatar person={people.partner} fallbackUri={people.partnerPhoto} fallbackName={partnerName} size={72} ring style={styles.overlap} />
            </View>
            <ThemedText type="title" style={styles.center} accessibilityRole="header">
              {P.connectedTitle(partnerName)}
            </ThemedText>
            <ThemedText type="date" themeColor="primary" style={styles.center}>
              {since ? P.connectedSince(formatDate(since, { month: 'long' })) : P.connectedNow}
            </ThemedText>
          </Card>

          <SettingsGroup footer={P.reconnectSub}>
            <ListRow icon="smartphone" title={P.reconnect} onPress={() => router.push('/link?kind=reconnect' as Href)} />
          </SettingsGroup>

          <SettingsGroup footer={P.unlinkSub}>
            <ListRow icon="log-out" iconColor="danger" iconBackground="statusDangerSoft" title={P.unlink} onPress={() => router.push('/us/unlink' as Href)} />
          </SettingsGroup>
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  grow: {
    flexGrow: 1,
  },
  page: {
    gap: Spacing.four,
  },
  hero: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.five,
  },
  avatars: {
    flexDirection: 'row',
    marginBottom: Spacing.two,
  },
  overlap: {
    marginLeft: -Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
});
