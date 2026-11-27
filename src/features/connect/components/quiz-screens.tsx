import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { Notice } from '@/components/ui/notice';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { ButtonHeight, Spacing } from '@/constants/theme';
import { useDbMutation } from '@/db/use-db-mutation';
import { track } from '@/lib/analytics';
import { useMyMemberId } from '@/features/couple';
import { tapFeedback } from '@/lib/haptics';
import { notifyPartner } from '@/features/notify';

import { saveAnswer, type AnswerInput } from '../api/connect-api';
import { quizById, QUIZZES, type Quiz } from '../content/quizzes';
import { useGate, useGates, useNames } from '../hooks/use-connect';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { quizGate } from '../lib/gates';
import { encodeQuiz, parseQuiz, quizScore } from '../lib/quiz';
import { revealView } from '../lib/reveal';
import { CONNECT_ROUTES } from '../lib/routes';
import { CONNECT_STRINGS } from '../strings';
import { WaitingPanel } from './answer-text';
import { ChoiceList } from './choice-list';
import { useRevealMoment } from './reveal-pair';

/** The five quizzes with where the couple is in each. */
export function QuizListScreen() {
  const router = useRouter();
  const me = useMyMemberId();
  const names = useNames();
  const gates = QUIZZES.map((quiz) => quizGate(quiz.id));
  const answers = useGates(gates);
  const strings = CONNECT_STRINGS.quiz;

  if (answers.isPending) return <LoadingState />;
  if (answers.error) return <ErrorState message={CONNECT_STRINGS.errors.load} onRetry={() => answers.refetch()} illustration={<Evy pose="sorry" size={120} />} />;

  return (
    <>
      <Stack.Screen options={{ title: strings.title }} />
      <Screen>
        <ThemedText type="body" themeColor="textSecondary">
          {strings.intro}
        </ThemedText>
        <View style={styles.list}>
          {QUIZZES.map((quiz) => {
            const view = revealView(answers.data ?? [], me, quizGate(quiz.id));
            const mine = parseQuiz(view.mine?.value, quiz.questions.length);
            const partner = parseQuiz(view.partner?.value, quiz.questions.length);
            const status =
              view.state === 'unanswered' ? strings.notStarted : mine && partner ? strings.score(quizScore(mine, partner).iKnow, quiz.questions.length) : strings.waiting(names.partner);
            return (
              <Card
                key={quiz.id}
                onPress={() => {
                  tapFeedback();
                  router.push(CONNECT_ROUTES.quiz(quiz.id));
                }}
                accessibilityLabel={`${quiz.title}. ${quiz.blurb} ${status}`}
                style={styles.quizCard}>
                <IconTile icon={view.state === 'revealed' ? 'trophy' : 'circle-help'} />
                <View style={styles.flex}>
                  <ThemedText type="cardTitle">{quiz.title}</ThemedText>
                  <ThemedText type="secondary" themeColor="textSecondary">
                    {quiz.blurb}
                  </ThemedText>
                  <ThemedText type="caption" themeColor={view.state === 'revealed' ? 'primary' : 'textSecondary'}>
                    {`${strings.questions(quiz.questions.length)} · ${status}`}
                  </ThemedText>
                </View>
                <Icon name="chevron-right" size={18} color="textTertiary" />
              </Card>
            );
          })}
        </View>
      </Screen>
    </>
  );
}

export type QuizScreenProps = { id: string };

/** Play a quiz (about me, then guessing my partner), wait, then see how well we know each other. */
export function QuizScreen({ id }: QuizScreenProps) {
  const quiz = quizById(id);
  const gate = quizGate(id);
  const { view, isPending, error, refetch } = useGate(gate);
  const strings = CONNECT_STRINGS.quiz;

  if (!quiz) return <NotFoundState illustration={<Evy pose="sorry" size={120} />} title={strings.notFound} />;
  if (isPending) return <LoadingState />;
  if (error) return <ErrorState message={CONNECT_STRINGS.errors.load} onRetry={() => refetch()} illustration={<Evy pose="sorry" size={120} />} />;

  const mine = parseQuiz(view.mine?.value, quiz.questions.length);
  const partner = parseQuiz(view.partner?.value, quiz.questions.length);

  return (
    <>
      <Stack.Screen options={{ title: quiz.title }} />
      {!mine ? <QuizPlay quiz={quiz} gate={gate} /> : partner ? <QuizResult quiz={quiz} gate={gate} mine={mine} partner={partner} /> : <QuizWaiting quiz={quiz} mine={mine.me} />}
    </>
  );
}

type Phase = 'me' | 'guess';

function QuizPlay({ quiz, gate }: { quiz: Quiz; gate: string }) {
  const names = useNames();
  const total = quiz.questions.length;
  const [phase, setPhase] = useState<Phase>('me');
  const [step, setStep] = useState(0);
  const [me, setMe] = useState<(number | null)[]>(() => Array(total).fill(null));
  const [guess, setGuess] = useState<(number | null)[]>(() => Array(total).fill(null));
  const save = useDbMutation(async (input: AnswerInput, db) => {
    await saveAnswer(input, { db });
    track('answer_saved', { kind: input.kind });
  });
  const strings = CONNECT_STRINGS.quiz;
  const started = me.some((value) => value !== null);
  useDiscardGuard(started && !save.isSuccess);

  const values = phase === 'me' ? me : guess;
  const complete = me.every((value) => value !== null) && guess.every((value) => value !== null);
  const position = (phase === 'me' ? 0 : total) + step;
  const question = quiz.questions[step];

  const pick = (index: number) => {
    tapFeedback();
    const next = [...values];
    next[step] = index;
    if (phase === 'me') setMe(next);
    else setGuess(next);
    if (step < total - 1) setStep(step + 1);
    else if (phase === 'me') {
      setPhase('guess');
      setStep(0);
    }
  };

  const back = () => {
    if (step > 0) setStep(step - 1);
    else if (phase === 'guess') {
      setPhase('me');
      setStep(total - 1);
    }
  };

  const submit = () => {
    if (!complete) return;
    tapFeedback();
    save.mutate(
      { gate, kind: 'quiz', promptId: quiz.id, value: encodeQuiz({ me: me as number[], guess: guess as number[] }) },
      { onSuccess: () => void notifyPartner('connect', { url: '/connect/quiz' }) },
    );
  };

  const canGoBack = step > 0 || phase === 'guess';
  return (
    <Screen
      footer={
        canGoBack || complete ? (
          <View style={styles.footer}>
            {/* Back is a round button the same height as the main one (a bare text link hugged the edge and the two didn't line up). */}
            {canGoBack && <IconButton icon="arrow-left" accessibilityLabel={strings.back} onPress={back} disabled={save.isPending} iconSize={20} style={styles.back} />}
            {complete && <Button title={strings.finish} loading={save.isPending} disabled={save.isPending} onPress={submit} style={styles.flex} />}
          </View>
        ) : undefined
      }>
      <View style={styles.progress}>
        <ThemedText type="overline" themeColor="primary">
          {(phase === 'me' ? strings.aboutYou : strings.aboutThem(names.partnerTitle)).toUpperCase()}
        </ThemedText>
        <ProgressBar fraction={position / (total * 2)} accessibilityLabel={strings.step(step + 1, total)} />
        <ThemedText type="caption" themeColor="textSecondary" tabular>
          {`${strings.step(step + 1, total)} · ${phase === 'me' ? strings.aboutYouHint : strings.aboutThemHint(names.partner)}`}
        </ThemedText>
      </View>
      <ThemedText type="title" accessibilityRole="header">
        {question.prompt}
      </ThemedText>
      <ChoiceList options={question.options} value={values[step]} onPick={pick} disabled={save.isPending} />
      {save.error && <Notice tone="danger" message={strings.saveFailed} />}
    </Screen>
  );
}

function QuizWaiting({ quiz, mine }: { quiz: Quiz; mine: number[] }) {
  const router = useRouter();
  const names = useNames();
  const strings = CONNECT_STRINGS.quiz;
  return (
    <Screen>
      {names.linked ? (
        <WaitingPanel title={strings.waiting(names.partner)} body={strings.waitingBody(names.partner)} />
      ) : (
        <>
          <WaitingPanel title={CONNECT_STRINGS.question.savedSolo} body={strings.soloBody} />
          <Button title={CONNECT_STRINGS.question.connect} variant="secondary" icon="qr-code" onPress={() => router.push(CONNECT_ROUTES.link)} />
        </>
      )}
      <View style={styles.list}>
        {quiz.questions.map((question, index) => (
          <Card key={question.prompt} style={styles.item}>
            <ThemedText type="secondary" themeColor="textSecondary">
              {question.prompt}
            </ThemedText>
            <ThemedText type="bodySemiBold">{question.options[mine[index]]}</ThemedText>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

function QuizResult({ quiz, gate, mine, partner }: { quiz: Quiz; gate: string; mine: { me: number[]; guess: number[] }; partner: { me: number[]; guess: number[] } }) {
  const names = useNames();
  const moment = useRevealMoment(gate, true);
  const score = quizScore(mine, partner);
  const strings = CONNECT_STRINGS.quiz;
  return (
    <Screen>
      {moment && <Evy pose="excited" size={96} style={styles.evy} />}
      <View style={styles.scores}>
        <ScoreTile label={strings.youKnow(names.partnerTitle)} score={score.iKnow} total={score.total} />
        <ScoreTile label={strings.theyKnow(names.partnerTitle)} score={score.partnerKnows} total={score.total} />
      </View>
      <View style={styles.list}>
        {score.items.map((item) => {
          const question = quiz.questions[item.index];
          return (
            <Card key={question.prompt} style={styles.item}>
              <ThemedText type="cardTitle">{question.prompt}</ThemedText>
              <ThemedText type="body">{strings.answeredBy(CONNECT_STRINGS.you, question.options[item.myAnswer])}</ThemedText>
              <ThemedText type="body">{strings.answeredBy(names.partnerTitle, question.options[item.partnerAnswer])}</ThemedText>
              <GuessLine text={strings.youGuessed(question.options[item.myGuess])} right={item.iWasRight} />
              <GuessLine text={strings.theyGuessed(names.partnerTitle, question.options[item.partnerGuess])} right={item.partnerWasRight} />
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

function ScoreTile({ label, score, total }: { label: string; score: number; total: number }) {
  return (
    <Card tone="backgroundSecondary" style={styles.scoreTile} accessible accessibilityLabel={`${label}: ${score} of ${total}`}>
      <ThemedText type="figure">{CONNECT_STRINGS.quiz.outOf(score, total)}</ThemedText>
      <ThemedText type="secondary" themeColor="textSecondary">
        {label}
      </ThemedText>
    </Card>
  );
}

function GuessLine({ text, right }: { text: string; right: boolean }) {
  const strings = CONNECT_STRINGS.quiz;
  return (
    <View style={styles.guess} accessible accessibilityLabel={`${text}. ${right ? strings.right : strings.wrong}`}>
      <Icon name={right ? 'circle-check' : 'x'} size={16} color={right ? 'statusOk' : 'textTertiary'} />
      <ThemedText type="secondary" themeColor={right ? 'statusOk' : 'textSecondary'} style={styles.flex}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.three - Spacing.one,
  },
  quizCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  back: {
    width: ButtonHeight,
    height: ButtonHeight,
    borderRadius: ButtonHeight / 2,
  },
  progress: {
    gap: Spacing.two,
  },
  item: {
    gap: Spacing.one,
  },
  evy: {
    alignSelf: 'center',
  },
  scores: {
    flexDirection: 'row',
    gap: Spacing.three - Spacing.one,
  },
  scoreTile: {
    flex: 1,
    gap: Spacing.one,
  },
  guess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
