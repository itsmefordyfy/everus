import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { tapFeedback } from '@/lib/haptics';

import { STARTER_THEMES, STARTERS, type StarterTheme } from '../content/starters';
import { newSeed, seededShuffle } from '../lib/shuffle';
import { CONNECT_STRINGS } from '../strings';

type ThemeFilter = StarterTheme | 'all';

const ENTER = FadeIn.duration(220).reduceMotion(ReduceMotion.System);

/** A shuffled deck of conversation starters, one card at a time, by theme. Nothing is saved. */
export function StartersScreen() {
  const [theme, setTheme] = useState<ThemeFilter>('all');
  const [seed, setSeed] = useState(newSeed);
  const [index, setIndex] = useState(0);
  const strings = CONNECT_STRINGS.starters;

  const deck = seededShuffle(
    STARTERS.filter((starter) => theme === 'all' || starter.theme === theme),
    seed,
  );
  const card = deck[index % deck.length];
  const options = [{ value: 'all' as const, label: strings.all }, ...STARTER_THEMES.map((value) => ({ value, label: strings.theme[value] }))];

  return (
    <>
      <Stack.Screen options={{ title: strings.title }} />
      <Screen
        footer={
          <View style={styles.footer}>
            <Button
              title={strings.shuffle}
              variant="secondary"
              icon="shuffle"
              onPress={() => {
                setSeed(newSeed());
                setIndex(0);
              }}
            />
            <Button
              title={strings.next}
              icon="arrow-right"
              style={styles.flex}
              onPress={() => {
                tapFeedback();
                setIndex(index + 1);
              }}
            />
          </View>
        }>
        <ThemedText type="body" themeColor="textSecondary">
          {strings.intro}
        </ThemedText>
        <ChipSelect
          options={options}
          value={theme}
          onChange={(value) => {
            setTheme(value);
            setIndex(0);
          }}
        />
        <Animated.View key={`${theme}:${seed}:${index}`} entering={ENTER}>
          <Card shape="hero" tone="backgroundSecondary" style={styles.card}>
            <Icon name="quote" size={24} color="primary" />
            <ThemedText type="special" selectable>
              {card.text}
            </ThemedText>
            <View style={styles.meta}>
              <ThemedText type="overline" themeColor="textSecondary">
                {strings.theme[card.theme].toUpperCase()}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary" tabular>
                {strings.count((index % deck.length) + 1, deck.length)}
              </ThemedText>
            </View>
          </Card>
        </Animated.View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  card: {
    minHeight: 260,
    gap: Spacing.three,
    justifyContent: 'space-between',
  },
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
