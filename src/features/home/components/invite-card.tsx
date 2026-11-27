import { StyleSheet, View } from 'react-native';

import { LogoMark } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { PrimaryButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';

import { HOME_STRINGS } from '../strings';

export type InviteCardProps = { onConnect: () => void };

/** Alone on this phone: a calm invitation to connect with the partner (by QR, no account). */
export function InviteCard({ onConnect }: InviteCardProps) {
  return (
    <Card shape="hero" tone="backgroundSecondary" style={styles.card}>
      <View style={styles.head}>
        <LogoMark size={22} />
        <ThemedText type="section">{HOME_STRINGS.invite.title}</ThemedText>
      </View>
      <ThemedText type="body" themeColor="textSecondary">
        {HOME_STRINGS.invite.message}
      </ThemedText>
      <PrimaryButton title={HOME_STRINGS.invite.action} icon="qr-code" onPress={onConnect} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
