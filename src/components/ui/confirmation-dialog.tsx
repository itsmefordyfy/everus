import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

import { Button } from './button';
import { FadingDialog } from './fading-dialog';
import { UI_STRINGS } from './strings';

export type ConfirmationDialogProps = {
  visible: boolean;
  /** The question, naming the thing ("Remove this memory?"). */
  title: string;
  /** What else goes with it, or what happens next. */
  message?: string;
  /** The action's own word ("Remove", "Unlink"), never just "OK" for something that can't be undone. */
  confirmLabel: string;
  cancelLabel?: string;
  /** The action removes or ends something: the confirm button in the danger style. */
  destructive?: boolean;
  /** Shows a spinner on the confirm button and blocks a second tap while the action runs. */
  busy?: boolean;
  /** A picture over the title: a feature may pass Evy; ui/ never imports her. */
  illustration?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * The app's own confirmation, a calm card in the brand's type instead of the system alert, for decisions that deserve a
 * moment (unlink a partner, open a capsule early, delete everything). The confirm button says the action; Cancel sits
 * beside it, and tapping outside or Back cancels.
 */
export function ConfirmationDialog({ visible, title, message, confirmLabel, cancelLabel = UI_STRINGS.cancel, destructive = false, busy = false, illustration, onConfirm, onCancel }: ConfirmationDialogProps) {
  return (
    <FadingDialog visible={visible} onCancel={busy ? () => {} : onCancel}>
      <View style={styles.text}>
        {illustration && <View style={styles.illustration}>{illustration}</View>}
        <ThemedText type="title" accessibilityRole="header" style={styles.center}>
          {title}
        </ThemedText>
        {message && (
          <ThemedText type="body" themeColor="textSecondary" style={styles.center}>
            {message}
          </ThemedText>
        )}
      </View>
      <View style={styles.actions}>
        <Button title={cancelLabel} variant="outline" onPress={onCancel} disabled={busy} style={styles.action} />
        <Button title={confirmLabel} variant={destructive ? 'danger' : 'primary'} onPress={onConfirm} loading={busy} style={styles.action} />
      </View>
    </FadingDialog>
  );
}

const styles = StyleSheet.create({
  text: {
    gap: Spacing.two,
    alignItems: 'center',
    paddingTop: Spacing.two,
  },
  illustration: {
    marginBottom: Spacing.one,
  },
  center: {
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  action: {
    flex: 1,
  },
});
