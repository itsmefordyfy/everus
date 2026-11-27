import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Spacing } from '@/constants/theme';

import { Button } from './button';
import { FadingDialog } from './fading-dialog';
import { UI_STRINGS } from './strings';

export type PickerDialogProps = {
  visible: boolean;
  /** The picker: the app's calendar or the time wheels. */
  children: ReactNode;
  onDone: () => void;
  onCancel: () => void;
};

/**
 * The card stays invisible this long once mounted, so the calendar or time wheels finish their first layout (they
 * measure their width, then redraw) before anything shows.
 */
const SETTLE_MS = 80;

/**
 * The card a date or time is picked in, the same on iPhone and Android: centred over a dimmed screen, Cancel and Done
 * side by side. Nothing changes until Done.
 */
export function PickerDialog({ visible, children, onDone, onCancel }: PickerDialogProps) {
  // The card scrolls only when the picker is taller than the room (a short window). Otherwise a scroll view that can't
  // move still competed with the time wheels' own scrolling for the touch, and a wheel sometimes froze (Bubblie).
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);
  const scrollable = content > viewport + 1 && viewport > 0;
  return (
    <FadingDialog visible={visible} onCancel={onCancel} settleMs={SETTLE_MS}>
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        scrollEnabled={scrollable}
        onLayout={(event: LayoutChangeEvent) => setViewport(event.nativeEvent.layout.height)}
        onContentSizeChange={(_width, height) => setContent(height)}
        style={styles.picker}>
        {children}
      </ScrollView>
      <View style={styles.actions}>
        <Button title={UI_STRINGS.cancel} variant="secondary" onPress={onCancel} style={styles.action} />
        <Button title={UI_STRINGS.done} onPress={onDone} style={styles.action} />
      </View>
    </FadingDialog>
  );
}

const styles = StyleSheet.create({
  picker: {
    flexGrow: 0,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  action: {
    flex: 1,
  },
});
