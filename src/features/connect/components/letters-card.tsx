import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Evy, EvyHead } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { ShortcutTile } from '@/components/ui/shortcut-tile';
import { Spacing } from '@/constants/theme';
import { NOTE_ROUTES, useUnreadNotesCount } from '@/features/notes';
import { tapFeedback } from '@/lib/haptics';

import { CONNECT_ROUTES } from '../lib/routes';
import { CONNECT_STRINGS } from '../strings';

const S = CONNECT_STRINGS.hub;

/**
 * Love notes and letters, up with today's question (owner's request, 2026-11-24: "love notes and letters should be one of
 * the core features in Connect"): what it is, a way to write one now, the inbox with what is waiting, and the other ways
 * to write to each other (Open When, time capsules, Ask Evy). It used to be the last section of the tab, below the
 * challenges.
 */
export function LettersCard() {
  const router = useRouter();
  const unread = useUnreadNotesCount();
  const go = (href: Parameters<typeof router.push>[0]) => () => {
    tapFeedback();
    router.push(href);
  };
  return (
    <Card shape="hero" style={styles.card}>
      <View style={styles.top}>
        <Evy pose="love-notes" size={84} />
        <View style={styles.text}>
          <ThemedText type="section" accessibilityRole="header">
            {S.letters}
          </ThemedText>
          <ThemedText type="secondary" themeColor="textSecondary">
            {S.lettersBlurb}
          </ThemedText>
          {unread > 0 && (
            <ThemedText type="secondarySemiBold" themeColor="primary" accessibilityLiveRegion="polite">
              {S.lettersUnread(unread)}
            </ThemedText>
          )}
        </View>
      </View>

      <Button title={S.writeNote} icon="pencil" onPress={go(NOTE_ROUTES.compose({ kind: 'note' }))} />

      <Divider />

      <View style={styles.more}>
        <ShortcutTile label={S.inbox} accessibilityLabel={unread > 0 ? `${S.inbox}, ${S.lettersUnread(unread)}` : S.inbox} icon="mail" onPress={go(NOTE_ROUTES.inbox)} />
        <ShortcutTile label={S.openWhen} icon="mail-open" onPress={go(CONNECT_ROUTES.openWhen)} />
        <ShortcutTile label={S.capsulesShort} accessibilityLabel={S.capsules} icon="hourglass" onPress={go(CONNECT_ROUTES.capsules)} />
        <ShortcutTile label={S.askEvy} illustration={<EvyHead feeling="happy" size={36} />} onPress={go(CONNECT_ROUTES.companion)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  more: {
    flexDirection: 'row',
  },
});
