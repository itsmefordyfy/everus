import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SettingsGroup } from '@/components/ui/settings-group';
import { Spacing } from '@/constants/theme';
import { daysBetween } from '@/lib/dates';
import { tapFeedback } from '@/lib/haptics';

import { APPRECIATION_PROMPTS } from '../content/appreciation';
import { useToday } from '../hooks/use-connect';
import { ROTATION_EPOCH } from '../lib/rotation';
import { CONNECT_ROUTES } from '../lib/routes';
import { CONNECT_STRINGS } from '../strings';

/**
 * Appreciation prompts: a prompt for the day (shuffle for another) and the full list. Writing one opens a love note
 * (`/notes/new?kind=note&prompt=…`, owned by the notes module) with the prompt as its start; nothing is kept here.
 */
export function AppreciationScreen() {
  const router = useRouter();
  const today = useToday();
  const count = APPRECIATION_PROMPTS.length;
  const dayIndex = ((daysBetween(ROTATION_EPOCH, today) % count) + count) % count;
  const [offset, setOffset] = useState(0);
  const prompt = APPRECIATION_PROMPTS[(dayIndex + offset) % count];
  const strings = CONNECT_STRINGS.appreciation;

  const write = (text: string) => {
    tapFeedback();
    router.push(CONNECT_ROUTES.writeNote(text));
  };

  return (
    <>
      <Stack.Screen options={{ title: strings.title }} />
      <Screen>
        <ThemedText type="body" themeColor="textSecondary">
          {strings.intro}
        </ThemedText>
        <Card shape="hero" tone="backgroundSecondary" style={styles.hero}>
          <ThemedText type="overline" themeColor="textSecondary">
            {strings.today.toUpperCase()}
          </ThemedText>
          <ThemedText type="special">{prompt}</ThemedText>
          <View style={styles.actions}>
            <Button title={strings.write} icon="pencil" onPress={() => write(prompt)} style={styles.flex} />
            <Button title={strings.shuffle} variant="secondary" icon="shuffle" onPress={() => setOffset(offset + 1)} accessibilityLabel={strings.shuffle} />
          </View>
        </Card>
        <SettingsGroup title={strings.all}>
          {APPRECIATION_PROMPTS.map((text) => (
            <ListRow key={text} title={text} titleLines={3} leading={<Icon name="hand-heart" size={18} color="primary" />} onPress={() => write(text)} />
          ))}
        </SettingsGroup>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: Spacing.three,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  flex: {
    flexGrow: 1,
  },
});
