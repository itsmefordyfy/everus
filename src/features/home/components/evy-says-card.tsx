import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EvyBadge } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { Spacing } from '@/constants/theme';
import { kvGetJson, kvSetJson } from '@/lib/kv';

import { EVY_SAYS } from '../evy-says-strings';
import type { EvySays, SaysAction } from '../lib/evy-says';

const DISMISSED_KEY = 'home:evy-says:dismissed';

type Dismissed = { day: string; kinds: string[] };

export type EvySaysCardProps = {
  says: EvySays;
  /** The phone's local day, for "not now" (it is for today only; tomorrow Evy has something new). */
  today: string;
  onAction: (action: SaysAction) => void;
};

/**
 * Evy's line on Home: her face on the soft circle, one sentence, one button, and a small "not now" that hides this line
 * until tomorrow (so she never nags). The feeling picks nothing visual today beyond her happy face: one consistent look.
 */
export function EvySaysCard({ says, today, onAction }: EvySaysCardProps) {
  const [dismissed, setDismissed] = useState<Dismissed>(() => kvGetJson<Dismissed>(DISMISSED_KEY, { day: '', kinds: [] }));
  const hidden = dismissed.day === today && dismissed.kinds.includes(says.kind);
  if (hidden) return null;

  const dismiss = () => {
    const next: Dismissed = { day: today, kinds: dismissed.day === today ? [...dismissed.kinds, says.kind] : [says.kind] };
    kvSetJson(DISMISSED_KEY, next);
    setDismissed(next);
  };

  return (
    <Card tone="primarySoft" style={styles.card} accessibilityLabel={`Evy: ${says.text}`}>
      <View style={styles.row}>
        <EvyBadge size={44} feeling={says.feeling === 'excited' ? 'excited' : says.feeling === 'love' ? 'love' : says.feeling === 'thinking' ? 'thinking' : says.feeling === 'listening' ? 'listening' : 'happy'} />
        <ThemedText type="body" style={styles.text}>
          {says.text}
        </ThemedText>
        <IconButton icon="x" accessibilityLabel={EVY_SAYS.action.dismiss} background="none" color="textSecondary" iconSize={18} onPress={dismiss} />
      </View>
      {says.action && <Button title={says.action.label} variant="secondary" onPress={() => onAction(says.action!.kind)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
    paddingTop: Spacing.one,
  },
});
