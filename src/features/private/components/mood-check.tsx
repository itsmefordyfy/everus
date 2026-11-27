import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { MoodRow } from '@/db/schema';

import { useSetMood } from '../hooks/use-journal';
import { isMoodLevel, type MoodLevel } from '../lib/moods';
import { PRIVATE_STRINGS } from '../strings';
import { MoodScale } from './mood-scale';

export type MoodCheckProps = {
  /** Today, `YYYY-MM-DD` (the row's id). */
  today: string;
  /** Today's saved check, if any. */
  mood: MoodRow | null;
};

const S = PRIVATE_STRINGS.mood;

/** Today's mood: one tap saves it (one row per day), then a few optional words, kept when the field is left. */
export function MoodCheck({ today, mood }: MoodCheckProps) {
  const setMood = useSetMood();
  const saved: MoodLevel | null = isMoodLevel(mood?.mood) ? (mood?.mood ?? null) : null;
  const [note, setNote] = useState(mood?.note ?? '');
  // The note field follows the saved row when it changes underneath (another day began, a check from elsewhere).
  const [noteFor, setNoteFor] = useState(mood?.id ?? null);
  if ((mood?.id ?? null) !== noteFor) {
    setNoteFor(mood?.id ?? null);
    setNote(mood?.note ?? '');
  }

  const saveNote = () => {
    if (!saved || note.trim() === (mood?.note ?? '').trim()) return;
    setMood.mutate({ date: today, mood: saved, note });
  };

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <ThemedText type="section" accessibilityRole="header">
          {S.title}
        </ThemedText>
        <ThemedText type="secondary" themeColor="textSecondary">
          {saved ? S.chosen(S.levels[saved]) : S.subtitle}
        </ThemedText>
      </View>
      <MoodScale value={saved} accessibilityLabel={S.title} onChange={(level) => setMood.mutate({ date: today, mood: level })} />
      {saved !== null && (
        <TextField
          label={S.noteLabel}
          placeholder={S.notePlaceholder}
          value={note}
          onChangeText={setNote}
          onBlur={saveNote}
          onSubmitEditing={saveNote}
          returnKeyType="done"
          maxLength={200}
        />
      )}
      {setMood.isError && <Notice tone="danger" message={S.saveFailed} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  heading: {
    gap: Spacing.half,
  },
});
