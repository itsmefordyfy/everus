import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { HeroInk, PhotoScrim, Radius, Spacing } from '@/constants/theme';
import type { CapsuleRow } from '@/db/schema';
import { MediaImage } from '@/features/couple';
import { letterDate } from '@/features/notes';
import { useTheme } from '@/hooks/use-theme';

import type { CapsuleLock } from '../lib/capsule-state';
import { CAPSULE_STRINGS } from '../strings';

export type CapsuleCardProps = {
  capsule: Pick<CapsuleRow, 'id' | 'title' | 'unlock_at' | 'cover'>;
  lock: CapsuleLock;
  openedAt?: string | null;
  onPress: () => void;
};

const S = CAPSULE_STRINGS.capsules;

/** A time capsule in the list: its cover photo (or a quiet blush panel), its name, and when it opens. */
export function CapsuleCard({ capsule, lock, openedAt, onPress }: CapsuleCardProps) {
  const theme = useTheme();
  const status = lock === 'locked' && capsule.unlock_at ? S.opensOn(letterDate(capsule.unlock_at)) : lock === 'ready' ? S.ready : openedAt ? S.openedOn(letterDate(openedAt)) : S.opened;
  const icon = lock === 'locked' ? 'lock' : lock === 'ready' ? 'sparkles' : 'lock-open';

  if (capsule.cover) {
    return (
      <Card onPress={onPress} padded={false} shape="hero" accessibilityLabel={`${capsule.title}. ${status}`} style={styles.photoCard}>
        <MediaImage table="capsules" column="cover" rowId={capsule.id} stored={capsule.cover} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={[...PhotoScrim.colors]} locations={[...PhotoScrim.locations]} style={StyleSheet.absoluteFill} />
        <View style={styles.photoWords}>
          <ThemedText type="title" style={{ color: HeroInk.text }} numberOfLines={2}>
            {capsule.title}
          </ThemedText>
          <View style={styles.status}>
            <Icon name={icon} size={14} tint={HeroInk.muted} />
            <ThemedText type="label" style={{ color: HeroInk.muted }}>
              {status}
            </ThemedText>
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Card onPress={onPress} accessibilityLabel={`${capsule.title}. ${status}`}>
      <View style={styles.plain}>
        <View style={[styles.well, { backgroundColor: theme.primarySoft }]}>
          <Icon name="hourglass" size={22} color="primary" />
        </View>
        <View style={styles.flex}>
          <ThemedText type="section" numberOfLines={2}>
            {capsule.title}
          </ThemedText>
          <View style={styles.status}>
            <Icon name={icon} size={14} color="textSecondary" />
            <ThemedText type="label" themeColor="textSecondary">
              {status}
            </ThemedText>
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  photoCard: {
    height: 200,
    overflow: 'hidden',
    borderRadius: Radius.hero,
  },
  photoWords: {
    position: 'absolute',
    left: Spacing.four,
    right: Spacing.four,
    bottom: Spacing.four,
    gap: Spacing.one,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  plain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  well: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
    gap: Spacing.one,
  },
});
