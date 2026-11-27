import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { HeroGradient, HeroInk, Radius, Spacing } from '@/constants/theme';
import { MediaImage } from '@/features/couple';
import { useTheme } from '@/hooks/use-theme';

import type { YearRecap } from '../lib/year-recap';
import { RECAP_STRINGS as S } from '../strings';

/** A card of the story: it eases in one after another, and just appears with Reduce Motion on. */
export function Reveal({ index, children }: { index: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  if (reduce) return <View>{children}</View>;
  return <Animated.View entering={FadeInDown.duration(380).delay(Math.min(index, 6) * 70)}>{children}</Animated.View>;
}

export type RecapCardsProps = {
  recap: YearRecap;
  names: string | null;
  formatDay: (day: string) => string;
};

/** The story's cards, top to bottom: the year, the numbers, the moments, the highlights, the milestones, how close you were, a closing line. */
export function RecapCards({ recap, names, formatDay }: RecapCardsProps) {
  const cards: { key: string; node: ReactNode }[] = [{ key: 'hero', node: <HeroCard recap={recap} names={names} /> }];
  if (recap.stats.length > 0) cards.push({ key: 'numbers', node: <NumbersCard recap={recap} /> });
  if (recap.highlights.length > 0) cards.push({ key: 'highlights', node: <HighlightsCard recap={recap} formatDay={formatDay} /> });
  const facts = factsOf(recap, formatDay);
  if (facts.length > 0) cards.push({ key: 'facts', node: <FactsCard rows={facts} /> });
  if (recap.milestones.length > 0) cards.push({ key: 'milestones', node: <MilestonesCard recap={recap} formatDay={formatDay} /> });
  if (recap.notes.total > 0 || recap.hearts.total > 0 || recap.questionsTogether > 0) cards.push({ key: 'closeness', node: <ClosenessCard recap={recap} /> });
  cards.push({ key: 'closing', node: <ClosingCard recap={recap} /> });
  return (
    <View style={styles.stack}>
      {cards.map((card, index) => (
        <Reveal key={card.key} index={index}>
          {card.node}
        </Reveal>
      ))}
    </View>
  );
}

function HeroCard({ recap, names }: { recap: YearRecap; names: string | null }) {
  const together = recap.daysTogether;
  return (
    <View style={styles.hero} accessible accessibilityLabel={`${names ?? S.hero.fallbackNames}. ${recap.year}. ${recap.headline}`}>
      <LinearGradient colors={HeroGradient} style={StyleSheet.absoluteFill} />
      <ThemedText type="overline" style={styles.heroMuted}>
        {S.hero.kicker.toUpperCase()}
      </ThemedText>
      <ThemedText type="display" style={styles.heroYear} accessibilityElementsHidden importantForAccessibility="no">
        {recap.year}
      </ThemedText>
      {names && (
        <ThemedText type="section" style={styles.heroInk}>
          {names}
        </ThemedText>
      )}
      <ThemedText type="special" style={styles.heroMuted}>
        {recap.headline}
      </ThemedText>
      {together && (
        <ThemedText type="secondary" style={styles.heroMuted}>
          {together.isNow ? S.together.soFar(together.days) : S.together.byEnd(together.days, recap.year)}
        </ThemedText>
      )}
    </View>
  );
}

function NumbersCard({ recap }: { recap: YearRecap }) {
  return (
    <Card style={styles.numbers} accessibilityLabel={recap.stats.map((stat) => `${stat.value.toLocaleString('en-US')} ${stat.label}`).join(', ')}>
      {recap.stats.map((stat) => (
        <View key={stat.key} style={styles.stat} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ThemedText type="figure" themeColor="primary">
            {stat.value.toLocaleString('en-US')}
          </ThemedText>
          <ThemedText type="secondary" themeColor="textSecondary">
            {stat.label}
          </ThemedText>
        </View>
      ))}
    </Card>
  );
}

function HighlightsCard({ recap, formatDay }: { recap: YearRecap; formatDay: (day: string) => string }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        {S.highlights.title}
      </ThemedText>
      <View style={styles.grid}>
        {recap.highlights.map((item) => {
          const video = item.cover.kind === 'video';
          return (
            <View key={item.id} style={styles.tile}>
              <View style={[styles.photo, { backgroundColor: theme.backgroundSecondary }]}>
                <MediaImage
                  table="memory_media"
                  column={video ? 'thumb_uri' : 'uri'}
                  rowId={item.cover.mediaId}
                  stored={video ? item.cover.thumbUri : item.cover.uri}
                  thumb={!video}
                  style={StyleSheet.absoluteFill}
                  accessibilityLabel={S.a11y.photo(item.title)}
                />
              </View>
              <ThemedText type="bodySemiBold" numberOfLines={1}>
                {item.title}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                {formatDay(item.date)}
              </ThemedText>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function FactRow({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.fact}>
      <View style={styles.factIcon} importantForAccessibility="no" accessibilityElementsHidden>
        <Icon name={icon} size={18} color="primary" />
      </View>
      <ThemedText type="body" style={styles.factText}>
        {text}
      </ThemedText>
    </View>
  );
}

type Fact = { icon: IconName; text: string };

function factsOf(recap: YearRecap, formatDay: (day: string) => string): Fact[] {
  const rows: Fact[] = [];
  const { first, last, busiestMonth } = recap.memories;
  if (first) rows.push({ icon: 'sparkles', text: `${S.firstMemory}: ${first.title}, ${formatDay(first.date)}.` });
  if (last) rows.push({ icon: 'heart', text: `${S.lastMemory}: ${last.title}, ${formatDay(last.date)}.` });
  if (busiestMonth) rows.push({ icon: 'calendar-days', text: S.busiestMonth(busiestMonth.month, busiestMonth.count) });
  if (recap.placeCount > 0) rows.push({ icon: 'map-pin', text: `${S.places(recap.placeCount)}${recap.places.length > 0 ? `: ${recap.places.join(', ')}.` : '.'}` });
  return rows;
}

function FactsCard({ rows }: { rows: readonly Fact[] }) {
  return (
    <Card style={styles.facts}>
      {rows.map((row) => (
        <FactRow key={row.text} icon={row.icon} text={row.text} />
      ))}
    </Card>
  );
}

function MilestonesCard({ recap, formatDay }: { recap: YearRecap; formatDay: (day: string) => string }) {
  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        {S.milestones.title}
      </ThemedText>
      <Card style={styles.facts}>
        {recap.milestones.map((item) => (
          <View key={item.id} style={styles.milestone}>
            <View style={styles.milestoneText}>
              <ThemedText type="bodySemiBold">{item.title}</ThemedText>
              {item.years > 0 && (
                <ThemedText type="caption" themeColor="textSecondary">
                  {item.years === 1 ? '1 year' : `${item.years} years`}
                </ThemedText>
              )}
            </View>
            <ThemedText type="date" themeColor="primary">
              {formatDay(item.date)}
            </ThemedText>
          </View>
        ))}
      </Card>
    </View>
  );
}

function ClosenessCard({ recap }: { recap: YearRecap }) {
  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        {S.closeness.title}
      </ThemedText>
      <Card style={styles.facts}>
        {recap.notes.total > 0 && <FactRow icon="mail" text={S.closeness.notes(recap.notes.sent, recap.notes.received)} />}
        {recap.hearts.total > 0 && <FactRow icon="heart" text={S.closeness.hearts(recap.hearts.sent, recap.hearts.received)} />}
        {recap.questionsTogether > 0 && <FactRow icon="message-circle" text={S.closeness.questions(recap.questionsTogether)} />}
        <ThemedText type="caption" themeColor="textSecondary">
          {S.closeness.privacy}
        </ThemedText>
      </Card>
    </View>
  );
}

function ClosingCard({ recap }: { recap: YearRecap }) {
  return (
    <Card tone="backgroundSecondary" style={styles.closing}>
      <ThemedText type="special" themeColor="primary" style={styles.center}>
        {recap.closing}
      </ThemedText>
    </Card>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.four },
  hero: {
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: Spacing.four,
    paddingVertical: Spacing.five,
    gap: Spacing.two,
    alignItems: 'center',
  },
  heroInk: { color: HeroInk.text, textAlign: 'center' },
  heroYear: { color: HeroInk.text, fontSize: 64, lineHeight: 72, textAlign: 'center' },
  heroMuted: { color: HeroInk.muted, textAlign: 'center' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  stat: { flexGrow: 1, flexBasis: '40%', gap: Spacing.half },
  section: { gap: Spacing.three },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  tile: { flexGrow: 1, flexBasis: '44%', maxWidth: '48.5%', gap: Spacing.half },
  photo: { aspectRatio: 1, borderRadius: Radius.card, borderCurve: 'continuous', overflow: 'hidden', marginBottom: Spacing.one },
  facts: { gap: Spacing.three },
  fact: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  factIcon: { paddingTop: Spacing.half },
  factText: { flex: 1 },
  milestone: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.three },
  milestoneText: { flex: 1, gap: Spacing.half },
  closing: { alignItems: 'center', paddingVertical: Spacing.five },
  center: { textAlign: 'center' },
});
