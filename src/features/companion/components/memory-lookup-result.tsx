import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { MemoryCard, useMemorySummaries, useStoryPeople } from '@/features/story';

import { lookupLabel, lookupMemories, type MemoryLookup } from '../lib/memory-lookup';
import { companionStrings } from '../strings';

export type MemoryLookupResultProps = { lookup: MemoryLookup };

const S = companionStrings.lookup;
/** Cards shown in the chat; the rest are one tap away in Story. */
const SHOWN = 6;

/** Memories Evy pulled up from the couple's own saved story, looked up again each time they are shown (nothing is stored here). */
export function MemoryLookupResult({ lookup }: MemoryLookupResultProps) {
  const memories = useMemorySummaries();
  const people = useStoryPeople();
  const label = lookupLabel(lookup);
  if (memories.isPending) return <ThemedText type="secondary">{S.looking}</ThemedText>;
  if (memories.isError) return <ThemedText type="secondary">{S.failed}</ThemedText>;
  const found = lookupMemories(memories.data ?? [], lookup);
  if (found.length === 0) {
    return (
      <View style={styles.box}>
        <ThemedText>{S.none(label)}</ThemedText>
        <ThemedText type="secondary">{S.noneHint}</ThemedText>
      </View>
    );
  }
  return (
    <View style={styles.box}>
      <ThemedText>{S.found(found.length, label)}</ThemedText>
      {found.slice(0, SHOWN).map((memory) => (
        <MemoryCard key={memory.id} memory={memory} author={memory.addedBy ? (people.byId.get(memory.addedBy) ?? null) : null} onPress={() => router.push(`/memory/${memory.id}`)} />
      ))}
      {found.length > SHOWN && <Button title={S.seeAll(found.length)} variant="secondary" onPress={() => router.push('/story')} />}
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: Spacing.three } });
