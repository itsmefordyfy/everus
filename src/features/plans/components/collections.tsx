import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { LoadMore } from '@/components/ui/load-more';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { ripple, showsPressed } from '@/components/ui/press';
import { SectionHeader } from '@/components/ui/section-header';
import { SettingsGroup } from '@/components/ui/settings-group';
import { Radius, Spacing } from '@/constants/theme';
import type { PlanKind, PlanRow } from '@/db/schema';
import { usePagedList } from '@/hooks/use-paged-list';
import { useTheme } from '@/hooks/use-theme';

import { PLAN_KINDS, type PlanCollections } from '../lib/plans';
import type { PlanVotes } from '../lib/votes';
import { PLANS_STRINGS } from '../strings';
import { KIND_ICONS } from './plan-look';
import { PlanListRow } from './plan-list-row';

const S = PLANS_STRINGS;
/** Rows shown before "Show more": enough to see the collection, short enough to keep the tab calm. */
const FIRST_ROWS = 6;

export type CollectionsProps = {
  collections: PlanCollections;
  counts: Record<PlanKind, number>;
  selected: PlanKind;
  onSelect: (kind: PlanKind) => void;
  votesFor: (planId: string) => PlanVotes;
  onOpen: (plan: PlanRow) => void;
  onAdd: (kind: PlanKind) => void;
  /** Adding to the chosen collection is EverUs Plus for this couple (travel, goals on Free): the Plus pill by its button. */
  addLocked?: boolean;
  onBrowseIdeas: () => void;
};

/** The five collections as tabs (each with its open count), and the chosen one's plans under them. */
export function Collections({ collections, counts, selected, onSelect, votesFor, onOpen, onAdd, addLocked = false, onBrowseIdeas }: CollectionsProps) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState<PlanKind | null>(null);
  const plans = collections[selected];
  const showAll = expanded === selected;
  // Expanded, a long collection still draws a page at a time (Show more adds the next).
  const paged = usePagedList(plans);
  const shown = showAll ? paged.shown : plans.slice(0, FIRST_ROWS);

  return (
    <View style={styles.root}>
      <SectionHeader title={S.collections.title} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.tabs} accessibilityRole="tablist" accessibilityLabel={S.collections.label}>
        {PLAN_KINDS.map((kind) => {
          const active = kind === selected;
          return (
            <Pressable
              key={kind}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${S.kinds[kind]}, ${counts[kind]}`}
              onPress={() => onSelect(kind)}
              android_ripple={ripple(theme.ripple)}
              style={({ pressed }) => [
                styles.tab,
                { backgroundColor: active ? theme.primarySoft : theme.backgroundElement, boxShadow: active ? undefined : theme.shadowCard },
                showsPressed(pressed) && styles.pressed,
              ]}>
              <Icon name={KIND_ICONS[kind]} size={18} color={active ? 'primary' : 'textSecondary'} />
              <ThemedText type="secondarySemiBold" themeColor={active ? 'primary' : 'text'} numberOfLines={1}>
                {S.kinds[kind]}
              </ThemedText>
              <ThemedText type="caption" themeColor={active ? 'primary' : 'textSecondary'} tabular>
                {counts[kind]}
              </ThemedText>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.actions}>
        <Button title={S.collections.add(selected)} icon="plus" variant="secondary" size="small" locked={addLocked} onPress={() => onAdd(selected)} style={styles.action} />
        {selected === 'date_idea' && <Button title={S.tab.ideas} icon="lightbulb" variant="outline" size="small" onPress={onBrowseIdeas} style={styles.action} />}
      </View>

      {plans.length === 0 ? (
        <EmptyState
          icon={KIND_ICONS[selected]}
          title={S.collections.emptyTitle(selected)}
          message={S.collections.emptyBody(selected)}
          action={selected === 'date_idea' ? <Button title={S.collections.browseIdeas} variant="secondary" onPress={onBrowseIdeas} /> : undefined}
          style={styles.empty}
        />
      ) : (
        <>
          <SettingsGroup>
            {shown.map((plan) => (
              <PlanListRow key={plan.id} plan={plan} votes={votesFor(plan.id)} onPress={() => onOpen(plan)} />
            ))}
          </SettingsGroup>
          {showAll && <LoadMore remaining={paged.remaining} onPress={paged.more} />}
          {plans.length > FIRST_ROWS && (
            <Button
              title={showAll ? S.collections.showLess : S.collections.showMore(plans.length - FIRST_ROWS)}
              variant="ghost"
              size="small"
              icon={showAll ? 'chevron-up' : 'chevron-down'}
              onPress={() => setExpanded(showAll ? null : selected)}
              style={styles.more}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.three,
  },
  // Runs to the screen's edges, so the tabs scroll from edge to edge while lining up with the content at rest.
  bleed: {
    marginHorizontal: -Spacing.three,
    flexGrow: 0,
  },
  tabs: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderCurve: 'continuous',
  },
  pressed: {
    opacity: 0.7,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  action: {
    alignSelf: 'flex-start',
  },
  empty: {
    paddingVertical: Spacing.three,
  },
  more: {
    alignSelf: 'center',
  },
});
