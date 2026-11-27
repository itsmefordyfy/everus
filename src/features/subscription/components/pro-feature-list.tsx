import { StyleSheet, View, type ViewProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { SUBSCRIPTION_STRINGS as S } from '../strings';

/** What EverUs Pro adds, each with what it means, as Ulamin's list under a subscriber's plan: an icon well and two lines. */
export function ProFeatureList({ style, ...rest }: ViewProps) {
  const theme = useTheme();
  return (
    <View style={[styles.list, style]} {...rest}>
      {S.proFeatures.map((feature) => (
        <View key={feature.title} style={styles.row}>
          <View style={[styles.iconWell, { backgroundColor: theme.primarySoft }]}>
            <Icon name={feature.icon as IconName} size={18} color="primary" />
          </View>
          <View style={styles.text}>
            <ThemedText type="label">{feature.title}</ThemedText>
            <ThemedText type="secondary" themeColor="textSecondary">
              {feature.hint}
            </ThemedText>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  iconWell: {
    width: 36,
    height: 36,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
