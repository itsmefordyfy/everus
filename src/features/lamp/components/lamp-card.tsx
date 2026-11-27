import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { ripple, showsPressed } from '@/components/ui/press';
import { Radius, Spacing } from '@/constants/theme';
import { usePartner } from '@/features/notes';
import { useTheme } from '@/hooks/use-theme';

import { useHeartWaiting } from '../hooks/use-heart-waiting';
import { LAMP_STRINGS } from '../strings';
import { HeartLamp } from './heart-lamp';

export type LampCardProps = {
  onPress: () => void;
};

const S = LAMP_STRINGS.card;

/** The heart lamp in Connect (owner, 2026-11-24): a card in the app's own surface with the lamp on it, which glows when the partner has sent a heart. */
export function LampCard({ onPress }: LampCardProps) {
  const theme = useTheme();
  const partner = usePartner();
  const waiting = useHeartWaiting();
  const line = waiting ? S.waiting(partner.name) : S.blurb(partner.name);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${S.title}. ${line}`}
      onPress={onPress}
      android_ripple={ripple(theme.ripple)}
      style={({ pressed }) => [styles.card, { backgroundColor: theme.backgroundElement, boxShadow: theme.shadowCard }, showsPressed(pressed) && styles.pressed]}>
      <HeartLamp mood={waiting ? 'them' : 'dark'} size={72} />
      <View style={styles.text}>
        <ThemedText type="cardTitle">{S.title}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={3}>
          {line}
        </ThemedText>
      </View>
      <Icon name="chevron-right" size={20} color="textSecondary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    minHeight: 88,
  },
  pressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
  text: { flex: 1, gap: Spacing.half },
});
