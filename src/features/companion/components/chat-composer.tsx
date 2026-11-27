import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { IconButton } from '@/components/ui/icon-button';
import { MaxContentWidth, MinTouchSize, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { CAPS } from '../lib/protocol';
import { companionStrings as strings } from '../strings';

export type ChatComposerProps = {
  onSend: (text: string) => void;
  /** Evy is answering: typing is fine, sending waits. */
  busy: boolean;
  /** Bottom padding: the home-indicator inset, or a small gap over the keyboard. */
  bottomInset: number;
  /** The title of a journal entry attached to the next message, if any. */
  attachedTitle: string | null;
  onAttach: () => void;
  onRemoveAttachment: () => void;
  /** The persistent disclaimer, small under the box. */
  footnote: string;
};

/** The message box pinned under the free chat, with Attach a journal entry and Send. */
export function ChatComposer({ onSend, busy, bottomInset, attachedTitle, onAttach, onRemoveAttachment, footnote }: ChatComposerProps) {
  const theme = useTheme();
  const [text, setText] = useState('');
  const canSend = !busy && text.trim() !== '';

  const send = () => {
    if (!canSend) return;
    tapFeedback();
    onSend(text.trim());
    setText('');
  };

  return (
    <View style={[styles.container, { paddingBottom: bottomInset, backgroundColor: theme.background }]}>
      {attachedTitle !== null && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${strings.attach.attached(attachedTitle)}. ${strings.attach.remove}`}
          onPress={onRemoveAttachment}
          style={[styles.attachment, { backgroundColor: theme.primarySoft }]}>
          <Icon name="lock" size={14} color="primary" />
          <ThemedText type="caption" themeColor="primary" numberOfLines={1} style={styles.attachmentText}>
            {strings.attach.attached(attachedTitle)}
          </ThemedText>
          <Icon name="x" size={14} color="primary" />
        </Pressable>
      )}
      <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border, boxShadow: theme.shadowCard }]}>
        <IconButton icon="notebook-pen" accessibilityLabel={strings.attach.button} background="none" color="textSecondary" iconSize={20} onPress={onAttach} style={styles.button} />
        <TextInput
          accessibilityLabel={strings.form.chatPlaceholder}
          value={text}
          onChangeText={setText}
          placeholder={strings.form.chatPlaceholder}
          placeholderTextColor={theme.textTertiary}
          selectionColor={theme.primary}
          cursorColor={theme.primary}
          multiline
          maxLength={CAPS.message}
          style={[styles.input, { color: theme.text }]}
        />
        {/* Brand-tinted glass when there's something to send, plain glass while empty (as Pawfetti's). */}
        <GlassIconButton
          icon="arrow-up"
          accessibilityLabel={strings.form.sendMessage}
          accessibilityState={{ disabled: !canSend }}
          color={canSend ? 'onPrimary' : 'textTertiary'}
          tint={canSend ? 'primary' : undefined}
          disabled={!canSend}
          onPress={send}
        />
      </View>
      <ThemedText type="caption" themeColor="textTertiary" style={styles.footnote}>
        {footnote}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  attachment: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one + Spacing.half,
    minHeight: MinTouchSize - Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    maxWidth: '100%',
  },
  attachmentText: {
    flexShrink: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.one,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.one,
  },
  input: {
    flex: 1,
    minHeight: MinTouchSize,
    maxHeight: 132,
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize,
    lineHeight: Typography.body.lineHeight,
    includeFontPadding: false,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.two + Spacing.half,
  },
  footnote: {
    textAlign: 'center',
    paddingHorizontal: Spacing.two,
  },
  button: {
    width: MinTouchSize,
    height: MinTouchSize,
  },
});
