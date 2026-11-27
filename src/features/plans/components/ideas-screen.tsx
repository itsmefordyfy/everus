import { Stack, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { useDbMutation } from '@/db/use-db-mutation';
import { track } from '@/lib/analytics';
import { successFeedback, tapFeedback } from '@/lib/haptics';

import { notifyPartner } from '@/features/notify';
import { saveIdea } from '../api/plans';
import { DATE_IDEAS, IDEA_CATEGORIES, type DateIdea, type IdeaBudget, type IdeaCategory } from '../content/date-ideas';
import { usePlans } from '../hooks/use-plans';
import { filterIdeas, ideaPlanId, shuffleIdeas } from '../lib/ideas';
import { planRoutes } from '../routes';
import { IDEA_BUDGET_LABELS, IDEA_CATEGORY_LABELS, PLANS_STRINGS } from '../strings';
import { IDEA_CATEGORY_ICONS } from './plan-look';

const S = PLANS_STRINGS;
const CATEGORY_OPTIONS = (['all', ...IDEA_CATEGORIES] as const).map((value) => ({ value, label: IDEA_CATEGORY_LABELS[value], icon: IDEA_CATEGORY_ICONS[value] }));
const BUDGETS = ['any', 'free', 'low', 'medium', 'high'] as const;
const BUDGET_OPTIONS = BUDGETS.map((value) => ({ value, label: IDEA_BUDGET_LABELS[value] }));
const CARD_HEIGHT = 300;

/** The idea deck: date ideas by kind and budget, one card at a time (swipe, or shuffle for a new order); save one to your ideas. */
export function IdeasScreen() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const plans = usePlans();
  const [category, setCategory] = useState<IdeaCategory | 'all'>('all');
  const [budget, setBudget] = useState<IdeaBudget | 'any'>('any');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000));
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);
  const list = useRef<FlatList<DateIdea>>(null);
  const save = useDbMutation(async (idea: DateIdea, db) => {
    const id = await saveIdea(idea, db);
    track('date_idea_saved');
    return id;
  });

  const deck = shuffleIdeas(filterIdeas(DATE_IDEAS, { category, budget }), seed);
  const saved = new Set((plans.data ?? []).map((plan) => plan.id));
  const current = Math.min(index, Math.max(0, deck.length - 1));

  const go = (next: number) => {
    const target = Math.max(0, Math.min(deck.length - 1, next));
    setIndex(target);
    list.current?.scrollToOffset({ offset: target * width, animated: !reduceMotion });
  };
  const refilter = (change: () => void) => {
    change();
    setIndex(0);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };
  const shuffle = () => {
    tapFeedback();
    refilter(() => setSeed((value) => value + 1));
  };

  return (
    <>
      <Stack.Screen options={{ title: S.ideas.title }} />
      <Screen>
        {/* The labels keep the page's margin; only the chip rows run edge to edge (the negative margin used to pull the labels out too). */}
        <View style={styles.filters}>
          <View style={styles.filter}>
            <ThemedText type="label" themeColor="textSecondary">
              {S.ideas.categoryLabel}
            </ThemedText>
            <ChipSelect value={category} onChange={(next) => refilter(() => setCategory(next))} options={CATEGORY_OPTIONS} inset={Spacing.three} style={styles.bleed} />
          </View>
          <View style={styles.filter}>
            <ThemedText type="label" themeColor="textSecondary">
              {S.ideas.budgetLabel}
            </ThemedText>
            <ChipSelect value={budget} onChange={(next) => refilter(() => setBudget(next))} options={BUDGET_OPTIONS} inset={Spacing.three} style={styles.bleed} />
          </View>
        </View>

        {save.isError && <Notice tone="danger" message={S.detail.saveFailed} />}

        {deck.length === 0 ? (
          <EmptyState
            illustration={<Evy pose="sleepy" size={120} />}
            title={S.ideas.noneTitle}
            message={S.ideas.noneBody}
            action={<Button title={S.ideas.reset} variant="secondary" onPress={() =>
                  refilter(() => {
                    setCategory('all');
                    setBudget('any');
                  })
                } />}
          />
        ) : (
          <View style={styles.deck} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
            {width > 0 && (
              <FlatList
                ref={list}
                key={`${category}|${budget}|${seed}`}
                data={deck}
                keyExtractor={(idea) => idea.id}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                // Room above and below, so the cards' soft shadow isn't cut off by the list's edges.
                contentContainerStyle={styles.pages}
                getItemLayout={(_data, at) => ({ length: width, offset: width * at, index: at })}
                onMomentumScrollEnd={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}
                accessibilityHint={S.ideas.swipeHint}
                renderItem={({ item }) => (
                  <View style={{ width }}>
                    <IdeaCard
                      idea={item}
                      saved={saved.has(ideaPlanId(item.id))}
                      saving={save.isPending && save.variables?.id === item.id}
                      onSave={() =>
                        save.mutate(item, {
                          onSuccess: (id) => {
                            successFeedback();
                            // A new idea saved for the two of you is news for the partner (never waited on).
                            void notifyPartner('plan', { url: `/plan/${id}` });
                          },
                        })
                      }
                      onOpen={() => router.push(planRoutes.plan(ideaPlanId(item.id)))}
                    />
                  </View>
                )}
              />
            )}
            <View style={styles.controls}>
              <ThemedText type="caption" themeColor="textSecondary" tabular accessibilityLiveRegion="polite" style={styles.position}>
                {S.ideas.position(current + 1, deck.length)}
              </ThemedText>
              {/* One bar: back, shuffle (the wide middle), next, all the same height. */}
              <View style={styles.bar}>
                <IconButton icon="chevron-left" accessibilityLabel={S.ideas.previous} onPress={() => go(current - 1)} disabled={current === 0} style={current === 0 && styles.faded} />
                <Button title={S.ideas.shuffle} icon="shuffle" variant="secondary" onPress={shuffle} style={styles.shuffle} />
                <IconButton icon="chevron-right" accessibilityLabel={S.ideas.next} onPress={() => go(current + 1)} disabled={current >= deck.length - 1} style={current >= deck.length - 1 && styles.faded} />
              </View>
            </View>
          </View>
        )}
      </Screen>
    </>
  );
}

type IdeaCardProps = { idea: DateIdea; saved: boolean; saving: boolean; onSave: () => void; onOpen: () => void };

function IdeaCard({ idea, saved, saving, onSave, onOpen }: IdeaCardProps) {
  return (
    <Card shape="hero" style={styles.card}>
      <View style={styles.cardTop}>
        {/* What kind of date on the left, what it costs on the right: the two facts that decide it, in one glance. */}
        <View style={styles.meta}>
          <View style={styles.category}>
            <Icon name={IDEA_CATEGORY_ICONS[idea.category]} size={16} color="primary" />
            <ThemedText type="overline" themeColor="primary">
              {IDEA_CATEGORY_LABELS[idea.category].toUpperCase()}
            </ThemedText>
          </View>
          <Badge label={S.ideas.budgetHint(idea.budget)} color={idea.budget === 'free' ? 'statusOk' : 'textSecondary'} background={idea.budget === 'free' ? 'statusOkSoft' : 'backgroundSelected'} icon="wallet" />
        </View>
        <ThemedText type="title" numberOfLines={3}>
          {idea.title}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          {idea.description}
        </ThemedText>
        {(() => {
          const extras = idea.tags.filter((tag) => !(IDEA_CATEGORIES as readonly string[]).includes(tag)).slice(0, 2);
          return extras.length > 0 ? (
            <View style={styles.tags}>
              {extras.map((tag) => (
                <ThemedText key={tag} type="caption" themeColor="textSecondary" style={styles.tag}>
                  {tag.replace('-', ' ')}
                </ThemedText>
              ))}
            </View>
          ) : null;
        })()}
      </View>
      <View style={styles.cardBottom}>
        {saved ? (
          <View style={styles.savedRow}>
            <View style={styles.savedText}>
              <Icon name="circle-check" size={18} color="statusOk" />
              <ThemedText type="secondarySemiBold" themeColor="statusOk">
                {S.ideas.saved}
              </ThemedText>
            </View>
            <Button title={S.ideas.open} variant="ghost" size="small" onPress={onOpen} />
          </View>
        ) : (
          <Button title={S.ideas.save} icon="bookmark" onPress={onSave} loading={saving} />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  bleed: {
    marginHorizontal: -Spacing.three,
  },
  deck: {
    gap: Spacing.three,
  },
  pages: {
    paddingVertical: Spacing.two,
  },
  filters: {
    gap: Spacing.three,
  },
  filter: {
    gap: Spacing.two,
  },
  card: {
    minHeight: CARD_HEIGHT,
    marginHorizontal: Spacing.one,
    justifyContent: 'space-between',
  },
  cardTop: {
    gap: Spacing.three,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  category: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  cardBottom: {
    gap: Spacing.three,
    marginTop: Spacing.four,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
  },
  tag: {
    textTransform: 'capitalize',
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  savedText: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  controls: {
    gap: Spacing.two,
  },
  position: {
    textAlign: 'center',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  shuffle: {
    flex: 1,
  },
  faded: {
    opacity: 0.4,
  },
});
