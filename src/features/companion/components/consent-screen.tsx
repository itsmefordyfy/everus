import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconTile } from '@/components/ui/icon-tile';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Toggle } from '@/components/ui/toggle';
import { Spacing } from '@/constants/theme';
import { useCouple } from '@/features/couple';
import { tapFeedback } from '@/lib/haptics';

import { useCheckinConsent } from '../hooks/use-companion';
import { companionStrings as strings } from '../strings';

export type ConsentScreenProps = {
  onDone: () => void;
};

const c = strings.consent;

/**
 * "What Evy sees" (opened from the chats list or from Our week, never in the way of a first chat): what is sent and what never is, that a third-party AI service answers, that Evy is not professional
 * advice, and the one shared choice, "Let Evy read our check-ins" (my answer row; the partner's shows once both chose).
 */
export function ConsentScreen({ onDone }: ConsentScreenProps) {
  const couple = useCouple();
  const consent = useCheckinConsent();
  const partnerName = couple.partner?.name ?? c.partnerFallback;
  const on = consent.status?.me === 'yes';

  const partnerLine = !consent.status
    ? null
    : couple.status !== 'linked'
      ? c.soloNote
      : consent.status.partner === 'yes'
        ? c.partnerYes(partnerName)
        : consent.status.partner === 'no'
          ? c.partnerNo(partnerName)
          : c.partnerUnknown(partnerName);

  return (
    <Screen footer={<Button title={c.done} onPress={onDone} />}>
      <View style={styles.hero}>
        <Evy pose="cheerful" size={120} />
        <ThemedText type="title" style={styles.center}>
          {c.title}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {c.lead}
        </ThemedText>
      </View>

      <View style={styles.points}>
        {c.points.map((point) => (
          <View key={point.title} style={styles.point}>
            <IconTile icon={point.icon} />
            <View style={styles.pointText}>
              <ThemedText type="cardTitle">{point.title}</ThemedText>
              <ThemedText type="secondary" themeColor="textSecondary">
                {point.body}
              </ThemedText>
            </View>
          </View>
        ))}
      </View>

      <Card style={styles.toggleCard}>
        <View style={styles.toggleRow}>
          <View style={styles.pointText}>
            <ThemedText type="cardTitle">{c.checkinTitle}</ThemedText>
            <ThemedText type="secondary" themeColor="textSecondary">
              {c.checkinBody}
            </ThemedText>
          </View>
          <Toggle
            value={on}
            disabled={!consent.status}
            accessibilityLabel={c.checkinTitle}
            onValueChange={(value) => {
              tapFeedback();
              void consent.set(value ? 'yes' : 'no');
            }}
          />
        </View>
        {partnerLine && (
          <ThemedText type="caption" themeColor="textSecondary">
            {partnerLine}
          </ThemedText>
        )}
      </Card>
      {consent.error && <Notice tone="danger" message={strings.errors.unknown} />}

      <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
        {c.thirdParty}
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  points: {
    gap: Spacing.three,
  },
  point: {
    flexDirection: 'row',
    gap: Spacing.three,
    alignItems: 'flex-start',
  },
  pointText: {
    flex: 1,
    gap: Spacing.half,
  },
  toggleCard: {
    gap: Spacing.two,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
});
