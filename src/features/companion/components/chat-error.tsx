import { StyleSheet, View } from 'react-native';

import { EvyHead } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ChatErrorProps = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

const AVATAR = 32;

/** Why Evy couldn't answer, beside her avatar, with one way forward (Pawfetti's ChatError). */
export function ChatError({ message, actionLabel, onAction }: ChatErrorProps) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <EvyHead feeling="sorry" size={AVATAR} />
      <View style={[styles.card, { backgroundColor: theme.statusWarnSoft }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <View style={styles.text}>
          <Icon name="info" size={18} color="statusWarn" />
          <ThemedText type="secondary" style={styles.message}>
            {message}
          </ThemedText>
        </View>
        {actionLabel && onAction && <Button title={actionLabel} size="small" variant="secondary" icon="refresh-cw" onPress={onAction} style={styles.action} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  card: {
    flex: 1,
    minWidth: AVATAR,
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
  },
  text: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  message: {
    flex: 1,
  },
  action: {
    alignSelf: 'flex-start',
  },
});
