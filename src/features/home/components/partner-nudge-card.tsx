import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { Spacing } from '@/constants/theme';
import { useLocalMedia } from '@/features/couple';

export type PartnerNudgeCardProps = {
  text: string;
  partner: { id: string; name: string; photo: string | null };
  onPress: () => void;
};

/** One gentle line from the partner's side ("Leo added a memory"), their face beside it. */
export function PartnerNudgeCard({ text, partner, onPress }: PartnerNudgeCardProps) {
  const uri = useLocalMedia('people', partner.id, 'photo', partner.photo);
  return (
    <Card onPress={onPress} accessibilityLabel={text} tone="primarySoft" style={styles.card}>
      <ProfileAvatar name={partner.name} uri={uri} size={36} accessibilityLabel="" />
      <View style={styles.text}>
        <ThemedText type="secondarySemiBold">{text}</ThemedText>
      </View>
      <Icon name="chevron-right" size={18} color="primary" />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  text: {
    flex: 1,
  },
});
