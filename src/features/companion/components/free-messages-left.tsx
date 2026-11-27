import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { MinTouchSize, Spacing } from '@/constants/theme';

import { companionStrings as strings } from '../strings';

export type FreeMessagesLeftProps = {
  /** Free messages left (1 or more; at 0 the chat shows the limit card instead). */
  left: number;
  limit: number;
};

/** "2 of 3 free messages left · Get Pro" above the message box, for someone without EverUs Pro (as CarMind's Free). */
export function FreeMessagesLeft({ left, limit }: FreeMessagesLeftProps) {
  const s = strings.free;
  return (
    <View style={styles.row}>
      <Icon name="sparkles" size={14} color="textSecondary" />
      <ThemedText type="caption" themeColor="textSecondary" tabular>
        {s.left(left, limit)}
      </ThemedText>
      <ThemedText type="caption" themeColor="textTertiary">
        ·
      </ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel={s.getProLabel} hitSlop={12} onPress={() => router.push('/paywall?reason=ai' as Href)} style={styles.link}>
        <ThemedText type="caption" themeColor="primaryText" style={styles.linkText}>
          {s.getPro}
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.one,
  },
  link: {
    minHeight: MinTouchSize / 2,
    justifyContent: 'center',
  },
  linkText: {
    fontWeight: 600,
  },
});
