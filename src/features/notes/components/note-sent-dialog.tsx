import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { FadingDialog } from '@/components/ui/fading-dialog';
import { Spacing } from '@/constants/theme';
import { Evy } from '@/components/evy';

import { endNoteSent, useNoteSent } from '../lib/note-sent-signal';
import { NOTES_STRINGS } from '../strings';

export type NoteSentDialogProps = {
  visible: boolean;
  partnerName: string;
  /** Whether the server pushed a notification to the partner's phone (false: they'll see it when they next open EverUs). */
  notified: boolean;
  onDone: () => void;
};

const S = NOTES_STRINGS.sentDialog;

/** After a note goes: says plainly that the partner has it (and whether their phone was notified). */
export function NoteSentDialog({ visible, partnerName, notified, onDone }: NoteSentDialogProps) {
  return (
    <FadingDialog visible={visible} onCancel={onDone}>
      <View style={styles.content}>
        <Evy pose="love-notes" size={120} />
        <ThemedText type="cardTitle" style={styles.center} accessibilityRole="header">
          {notified ? S.title(partnerName) : S.titleQuiet}
        </ThemedText>
        <ThemedText type="secondary" style={styles.center}>
          {notified ? S.notified(partnerName) : S.quiet(partnerName)}
        </ThemedText>
        <Button title={S.done} onPress={onDone} style={styles.full} />
      </View>
    </FadingDialog>
  );
}

/** Takes no props; mounted once at the root. */
export type NoteSentHostProps = Record<string, never>;

/** Shows "Love note sent" when the composer asks for it (`showNoteSentAfterClose`), over whatever is beneath. */
export function NoteSentHost(_props: NoteSentHostProps) {
  const sent = useNoteSent();
  return <NoteSentDialog visible={sent !== null} partnerName={sent?.partnerName ?? ''} notified={sent?.notified ?? false} onDone={endNoteSent} />;
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: Spacing.three, padding: Spacing.four },
  center: { textAlign: 'center' },
  full: { alignSelf: 'stretch' },
});
