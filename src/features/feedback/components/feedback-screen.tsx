import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { OptionList } from '@/components/ui/option-list';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { SUPPORT_EMAIL } from '@/constants/legal';
import { Spacing } from '@/constants/theme';
import { tapFeedback } from '@/lib/haptics';

import { useSendFeedback } from '../hooks/use-send-feedback';
import { FEEDBACK_STRINGS as F } from '../strings';
import { FEEDBACK_CATEGORIES, type FeedbackCategory } from '../types';

/** Send feedback, from Settings → About: what it's about and the couple's own words, opened in their mail app to send. */
export function FeedbackScreen() {
  const [category, setCategory] = useState<FeedbackCategory | null>(null);
  const [message, setMessage] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const { send, sending } = useSendFeedback();

  const categoryError = showErrors && category === null ? F.categoryRequired : null;
  const messageError = showErrors && message.trim() === '' ? F.detailsRequired : null;

  const submit = async () => {
    if (category === null || message.trim() === '') {
      setShowErrors(true);
      return;
    }
    tapFeedback();
    await send({ category, message });
  };

  return (
    <>
      <Stack.Screen options={{ title: F.title }} />
      <Screen footer={<Button title={F.send} icon="mail" loading={sending} onPress={() => void submit()} />}>
        <View style={styles.page}>
          <ThemedText type="secondary" themeColor="textSecondary">
            {F.intro}
          </ThemedText>
          <View style={styles.field}>
            <OptionList
              title={F.category}
              options={FEEDBACK_CATEGORIES.map((value) => ({ value, title: F.categories[value] }))}
              // OptionList always marks one; none is chosen yet, so nothing it lists matches.
              value={category ?? ('' as FeedbackCategory)}
              onChange={setCategory}
            />
            {categoryError && (
              <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
                {categoryError}
              </ThemedText>
            )}
          </View>
          <TextField label={F.details} value={message} onChangeText={setMessage} placeholder={F.placeholder} multiline autoCapitalize="sentences" error={messageError} />
          <ThemedText type="caption" themeColor="textTertiary">
            {F.privacy(SUPPORT_EMAIL)}
          </ThemedText>
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: Spacing.four,
  },
  field: {
    gap: Spacing.two,
  },
});
