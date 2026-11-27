import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInRight, ReduceMotion } from 'react-native-reanimated';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { UI_STRINGS } from '@/components/ui/strings';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import { useDbMutation } from '@/db/use-db-mutation';
import { useCouple, useMyMemberId } from '@/features/couple';
import { useRequirePlus } from '@/features/subscription';
import { successFeedback, tapFeedback } from '@/lib/haptics';

import { saveLoveLanguage } from '../api/connect-api';
import { isLoveLanguage, LOVE_LANGUAGE_KEYS, LOVE_LANGUAGE_QUIZ, LOVE_LANGUAGES, type LoveLanguage } from '../content/love-languages';
import { useNames, usePeople } from '../hooks/use-connect';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { scoreLoveLanguages, type LoveLanguagePick, type LoveLanguageResult } from '../lib/love-language';
import { CONNECT_ROUTES } from '../lib/routes';
import { CONNECT_STRINGS } from '../strings';

const ENTER = FadeInRight.duration(240).reduceMotion(ReduceMotion.System);

/** The five lessons with ideas, and both partners' results (the partner's shows once I've taken the quiz too). */
export function LoveLanguagesScreen() {
  const gate = useRequirePlus();
  const router = useRouter();
  const me = useMyMemberId();
  const couple = useCouple();
  const names = useNames();
  const people = usePeople();
  const strings = CONNECT_STRINGS.loveLanguages;

  if (people.isPending) return <LoadingState />;
  if (people.error) return <ErrorState message={CONNECT_STRINGS.errors.load} onRetry={() => people.refetch()} illustration={<Evy pose="sorry" size={120} />} />;

  const mineRow = people.data?.find((row) => row.id === me);
  const theirRow = people.data?.find((row) => row.id === couple.partner?.memberId) ?? people.data?.find((row) => row.id !== me);
  const mine = isLoveLanguage(mineRow?.love_language) ? mineRow.love_language : null;
  const theirs = isLoveLanguage(theirRow?.love_language) ? theirRow.love_language : null;
  const theirLine = !mine ? strings.takeFirst(names.partner) : theirs ? LOVE_LANGUAGES[theirs].title : strings.waitingFor(names.partnerTitle);

  return (
    <>
      <Stack.Screen options={{ title: strings.title }} />
      <Screen>
        <ThemedText type="body" themeColor="textSecondary">
          {strings.intro}
        </ThemedText>
        <View style={styles.results}>
          <ResultTile label={strings.yourResult} value={mine ? LOVE_LANGUAGES[mine].title : strings.notTaken} highlighted={!!mine} />
          {names.linked && <ResultTile label={strings.theirResult(names.partnerTitle)} value={theirLine} highlighted={!!mine && !!theirs} />}
        </View>
        <Button
          title={mine ? strings.retake : strings.quiz}
          variant={mine ? 'secondary' : 'primary'}
          icon="sparkles"
          onPress={() => gate.requirePlus('love_languages', () => router.push(CONNECT_ROUTES.loveLanguageQuiz))}
        />
        <ThemedText type="caption" themeColor="textSecondary">
          {strings.quizBlurb}
        </ThemedText>

        <Section title={strings.lessons}>
          <View style={styles.list}>
            {LOVE_LANGUAGE_KEYS.map((key) => {
              const lesson = LOVE_LANGUAGES[key];
              return (
                <Card key={key} style={styles.lesson}>
                  <ThemedText type="section">{lesson.title}</ThemedText>
                  <ThemedText type="body">{lesson.lesson}</ThemedText>
                  <ThemedText type="overline" themeColor="primary">
                    {strings.ideas.toUpperCase()}
                  </ThemedText>
                  {lesson.ideas.map((idea) => (
                    <View key={idea} style={styles.idea}>
                      <Icon name="sparkles" size={14} color="primary" />
                      <ThemedText type="secondary" style={styles.flex}>
                        {idea}
                      </ThemedText>
                    </View>
                  ))}
                </Card>
              );
            })}
          </View>
        </Section>
      </Screen>
    </>
  );
}

function ResultTile({ label, value, highlighted }: { label: string; value: string; highlighted: boolean }) {
  return (
    <Card tone={highlighted ? 'backgroundSecondary' : 'backgroundElement'} style={styles.resultTile} accessible accessibilityLabel={`${label}: ${value}`}>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type={highlighted ? 'section' : 'secondary'} themeColor={highlighted ? 'text' : 'textSecondary'}>
        {value}
      </ThemedText>
    </Card>
  );
}

/** Fifteen choices between two ways of feeling loved; the result is saved to my profile. */
export function LoveLanguageQuizScreen() {
  const router = useRouter();
  const [picks, setPicks] = useState<(LoveLanguagePick | null)[]>(() => Array(LOVE_LANGUAGE_QUIZ.length).fill(null));
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<LoveLanguageResult | null>(null);
  const save = useDbMutation((language: LoveLanguage, db) => saveLoveLanguage(language, { db }));
  const strings = CONNECT_STRINGS.loveLanguages;
  const total = LOVE_LANGUAGE_QUIZ.length;
  useDiscardGuard(picks.some((pick) => pick !== null) && !result);

  const finish = (all: (LoveLanguagePick | null)[]) => {
    const scored = scoreLoveLanguages(all);
    if (!scored.top) return;
    const top = scored.top;
    save.mutate(top, {
      onSuccess: () => {
        successFeedback();
        setResult(scored);
      },
    });
  };

  const pick = (choice: LoveLanguagePick) => {
    tapFeedback();
    const next = [...picks];
    next[step] = choice;
    setPicks(next);
    if (step < total - 1) setStep(step + 1);
    else finish(next);
  };

  if (result?.top) {
    const top = LOVE_LANGUAGES[result.top];
    return (
      <>
        <Stack.Screen options={{ title: strings.quizTitle }} />
        <Screen footer={<Button title={strings.done} onPress={() => router.back()} />}>
          <View style={styles.center}>
            <Evy pose="hero" size={120} />
            <ThemedText type="overline" themeColor="textSecondary">
              {strings.resultTitle.toUpperCase()}
            </ThemedText>
            <ThemedText type="title" style={styles.centerText}>
              {top.title}
            </ThemedText>
          </View>
          <ThemedText type="body">{top.lesson}</ThemedText>
          <Card style={styles.lesson}>
            {result.ranked.map((key) => (
              <View key={key} style={styles.score}>
                <ThemedText type="secondary" style={styles.flex}>
                  {LOVE_LANGUAGES[key].title}
                </ThemedText>
                <View style={styles.scoreBar}>
                  <ProgressBar fraction={result.scores[key] / 6} accessibilityLabel={strings.scoreLine(LOVE_LANGUAGES[key].title, result.scores[key])} />
                </View>
              </View>
            ))}
          </Card>
        </Screen>
      </>
    );
  }

  const question = LOVE_LANGUAGE_QUIZ[step];
  return (
    <>
      <Stack.Screen options={{ title: strings.quizTitle }} />
      <Screen footer={step > 0 ? <Button title={CONNECT_STRINGS.quiz.back} variant="outline" icon="arrow-left" onPress={() => setStep(step - 1)} disabled={save.isPending} /> : undefined}>
        <View style={styles.progress}>
          <ThemedText type="caption" themeColor="textSecondary" tabular>
            {strings.step(step + 1, total)}
          </ThemedText>
          <ProgressBar fraction={step / total} accessibilityLabel={strings.step(step + 1, total)} />
        </View>
        <ThemedText type="title" accessibilityRole="header">
          {strings.quizPrompt}
        </ThemedText>
        <Animated.View key={step} entering={ENTER} style={styles.list}>
          {(['a', 'b'] as const).map((side) => (
            <Card key={side} shape="hero" tone={picks[step] === side ? 'backgroundSecondary' : 'backgroundElement'} onPress={save.isPending ? undefined : () => pick(side)} accessibilityLabel={question[side].text} style={styles.option}>
              <ThemedText type="special">{question[side].text}</ThemedText>
            </Card>
          ))}
        </Animated.View>
        {save.error && <Notice tone="danger" message={strings.saveFailed} />}
        {save.error && <Button title={UI_STRINGS.tryAgain} variant="secondary" onPress={() => finish(picks)} />}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  results: {
    flexDirection: 'row',
    gap: Spacing.three - Spacing.one,
  },
  resultTile: {
    flex: 1,
    gap: Spacing.one,
  },
  list: {
    gap: Spacing.three - Spacing.one,
  },
  lesson: {
    gap: Spacing.two,
  },
  idea: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'flex-start',
    paddingTop: Spacing.half,
  },
  flex: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  centerText: {
    textAlign: 'center',
  },
  score: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  scoreBar: {
    width: 110,
  },
  progress: {
    gap: Spacing.two,
  },
  option: {
    minHeight: 110,
    justifyContent: 'center',
  },
});
