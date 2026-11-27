import { useRouter } from 'expo-router';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Spacing } from '@/constants/theme';
import { useMyMemberId } from '@/features/couple';
import { tapFeedback } from '@/lib/haptics';

import { challengeById } from '../content/challenges';
import { useChallengeData, useNames, useToday } from '../hooks/use-connect';
import { activeRunFor, challengeProgress, latestRunFor } from '../lib/challenge';
import { CONNECT_ROUTES } from '../lib/routes';
import { CONNECT_STRINGS } from '../strings';

export type ChallengeCardProps = {
  challengeId: string;
  style?: StyleProp<ViewStyle>;
};

/** A challenge with where the couple is in it: not started, day N of M with a progress ring, or completed. */
export function ChallengeCard({ challengeId, style }: ChallengeCardProps) {
  const router = useRouter();
  const me = useMyMemberId();
  const today = useToday();
  const names = useNames();
  const { runs, days } = useChallengeData();
  const challenge = challengeById(challengeId);
  if (!challenge) return null;
  const strings = CONNECT_STRINGS.challenges;

  const active = activeRunFor(runs, challengeId);
  const latest = latestRunFor(runs, challengeId);
  const shown = active ?? (latest?.status === 'done' ? latest : null);
  const progress = shown ? challengeProgress(shown, days, me, challenge.days.length, today, names.linked) : null;
  const done = shown?.status === 'done' || !!progress?.complete;
  const status = !shown || !progress ? strings.notStarted : done ? strings.completed : strings.dayOf(progress.today, progress.length);

  return (
    <Card
      onPress={() => {
        tapFeedback();
        router.push(CONNECT_ROUTES.challenge(challengeId));
      }}
      accessibilityLabel={`${challenge.title}. ${status}`}
      style={[styles.card, style]}>
      <IconTile icon={challenge.icon} />
      <View style={styles.text}>
        <ThemedText type="cardTitle">{challenge.title}</ThemedText>
        <ThemedText type="secondary" themeColor="textSecondary" numberOfLines={2}>
          {shown ? status : challenge.blurb}
        </ThemedText>
      </View>
      {progress ? (
        <ProgressRing fraction={done ? 1 : progress.fraction} done={done} size={48} accessibilityLabel={strings.ringLabel(Math.round((done ? 1 : progress.fraction) * 100))}>
          {done ? (
            <Icon name="check" size={18} color="statusOk" />
          ) : (
            <ThemedText type="caption" tabular>
              {progress.today}
            </ThemedText>
          )}
        </ProgressRing>
      ) : (
        <ThemedText type="caption" themeColor="textSecondary" tabular>
          {strings.days(challenge.days.length)}
        </ThemedText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
