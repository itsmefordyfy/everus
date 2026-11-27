import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { ListRow } from '@/components/ui/list-row';
import { SettingsGroup } from '@/components/ui/settings-group';
import { Spacing } from '@/constants/theme';

import { HOME_STRINGS } from '../strings';

const S = HOME_STRINGS.firstRun;

export type FirstRunCardProps = {
  /** Evy leads the invitations, unless another Evy is already on Home (the anniversary celebration). */
  showEvy: boolean;
  onAddMemory: () => void;
  onPlan: () => void;
  onQuestion: () => void;
};

/** Nothing kept yet: Evy and three quiet places to begin, instead of a page of empty sections. */
export function FirstRunCard({ showEvy, onAddMemory, onPlan, onQuestion }: FirstRunCardProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.intro}>
        {showEvy && <Evy pose="memories" size={128} />}
        <ThemedText type="title" style={styles.center} accessibilityRole="header">
          {S.title}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary" style={styles.center}>
          {S.message}
        </ThemedText>
      </View>
      <SettingsGroup>
        <ListRow icon="image" title={S.memory} subtitle={S.memoryHint} onPress={onAddMemory} />
        <ListRow icon="calendar-plus" title={S.plan} subtitle={S.planHint} onPress={onPlan} />
        <ListRow icon="message-circle-heart" title={S.question} subtitle={S.questionHint} onPress={onQuestion} />
      </SettingsGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.three,
  },
  intro: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
});
