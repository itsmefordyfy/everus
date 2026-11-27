import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EvyBadge } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChipSelect, type ChipOption } from '@/components/ui/chip-select';
import { FadingDialog } from '@/components/ui/fading-dialog';
import { Spacing } from '@/constants/theme';

import { FEEDBACK_REASONS, RATING_COPY, type FeedbackReason } from '../lib/rating-copy';

export type RatingAnswer =
  | { kind: 'love' }
  | { kind: 'later' }
  | { kind: 'closed' }
  | { kind: 'feedback'; sentiment: 'okay' | 'not_really'; reason: FeedbackReason | 'none'; write: boolean };

export type RatingPromptProps = {
  visible: boolean;
  onAnswer: (answer: RatingAnswer) => void;
};

type PickedReason = FeedbackReason | 'none';
const REASON_OPTIONS: readonly ChipOption<PickedReason>[] = FEEDBACK_REASONS;

/**
 * EverUs's own question, a calm card in the app's style (never made to look like the store's review sheet): "Enjoying EverUs?"
 * and three honest answers. Only "Yes, I love it!" goes on to the store's real review sheet (the host asks for it);
 * "It's okay" and "Not really" ask what could be better, optionally, and never push a public review. Closing it by tapping
 * outside or Back is a dismissal, except after "It's okay" or "Not really", which was already an answer.
 */
export function RatingPrompt({ visible, onAnswer }: RatingPromptProps) {
  const [sentiment, setSentiment] = useState<'okay' | 'not_really' | null>(null);
  const [reason, setReason] = useState<PickedReason>('none');

  // A fresh question each time it opens (never the last one's second step); it keeps what it shows while it fades out.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setSentiment(null);
      setReason('none');
    }
  }

  const close = () => (sentiment ? onAnswer({ kind: 'feedback', sentiment, reason, write: false }) : onAnswer({ kind: 'closed' }));

  return (
    <FadingDialog visible={visible} onCancel={close}>
      {sentiment === null ? (
        <>
          <View style={styles.text}>
            <EvyBadge size={64} feeling="happy" />
            <ThemedText type="title" accessibilityRole="header" style={styles.center}>
              {RATING_COPY.title}
            </ThemedText>
            <ThemedText type="body" themeColor="textSecondary" style={styles.center}>
              {RATING_COPY.body}
            </ThemedText>
          </View>
          <View style={styles.actions}>
            <Button title={RATING_COPY.love} onPress={() => onAnswer({ kind: 'love' })} />
            <Button title={RATING_COPY.okay} variant="secondary" onPress={() => setSentiment('okay')} />
            <Button title={RATING_COPY.notReally} variant="secondary" onPress={() => setSentiment('not_really')} />
            <Button title={RATING_COPY.later} variant="ghost" onPress={() => onAnswer({ kind: 'later' })} />
          </View>
        </>
      ) : (
        <>
          <ThemedText type="title" accessibilityRole="header" style={styles.center}>
            {sentiment === 'okay' ? RATING_COPY.feedbackTitleOkay : RATING_COPY.feedbackTitleNot}
          </ThemedText>
          <ChipSelect options={REASON_OPTIONS} value={reason === 'none' ? null : reason} onChange={setReason} wrap align="center" />
          <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
            {RATING_COPY.feedbackHint}
          </ThemedText>
          <View style={styles.actions}>
            <Button title={RATING_COPY.write} icon="mail" onPress={() => onAnswer({ kind: 'feedback', sentiment, reason, write: true })} />
            <Button title={RATING_COPY.skip} variant="ghost" onPress={() => onAnswer({ kind: 'feedback', sentiment, reason, write: false })} />
          </View>
        </>
      )}
    </FadingDialog>
  );
}

const styles = StyleSheet.create({
  text: {
    gap: Spacing.two,
    alignItems: 'center',
    paddingTop: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  actions: {
    gap: Spacing.two,
  },
});
