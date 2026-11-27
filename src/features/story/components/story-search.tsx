import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ChipSelect } from '@/components/ui/chip-select';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { TextField } from '@/components/ui/text-field';
import { InputHeight, MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { parseISODate } from '@/lib/calendar';

import { activeFilterCount, monthsWithMemories, withMonth, withYear, yearsWithMemories, type StoryChip, type StoryFilter } from '../lib/filters';
import type { MemorySummary } from '../lib/types';
import { STORY_STRINGS } from '../strings';

export type StorySearchProps = {
  filter: StoryFilter;
  onChange: (filter: StoryFilter) => void;
  /** Every memory, for the year and month chips. */
  memories: readonly MemorySummary[];
  /** Favorites view: the Favorites chip is implied, so it's not offered. */
  hideFavoritesChip?: boolean;
};

const CHIPS: readonly StoryChip[] = ['photos', 'videos', 'favorites', 'place'];

const monthName = (month: number) => parseISODate(`2000-${String(month).padStart(2, '0')}-01`).toLocaleDateString(undefined, { month: 'short' });

/**
 * The story's search: a field for words (title, caption, place) with a Filter button beside it that opens year and
 * month chips and the kind chips (photos, videos, favorites, with a place). The button shows how many filters are on.
 */
export function StorySearch({ filter, onChange, memories, hideFavoritesChip = false }: StorySearchProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const active = activeFilterCount(filter);
  const years = yearsWithMemories(memories);
  const months = filter.year !== null ? monthsWithMemories(memories, filter.year) : [];
  const chips = CHIPS.filter((chip) => !(hideFavoritesChip && chip === 'favorites'));

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <TextField
          label={STORY_STRINGS.search.label}
          labelHidden
          placeholder={STORY_STRINGS.search.placeholder}
          value={filter.query}
          onChangeText={(query) => onChange({ ...filter, query })}
          returnKeyType="search"
          autoCorrect={false}
          style={styles.field}
          trailing={
            filter.query ? (
              <IconButton icon="x" accessibilityLabel={STORY_STRINGS.search.clear} background="none" color="textSecondary" iconSize={16} onPress={() => onChange({ ...filter, query: '' })} />
            ) : (
              <View style={styles.searchGlyph}>
                <Icon name="search" size={18} color="textTertiary" />
              </View>
            )
          }
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={active ? STORY_STRINGS.search.filtersOn(active) : STORY_STRINGS.search.filters}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((value) => !value)}
          style={({ pressed }) => [styles.filterButton, { backgroundColor: open || active ? theme.primarySoft : theme.backgroundSelected }, pressed && styles.pressed]}>
          <Icon name="sliders-horizontal" size={20} color={open || active ? 'primary' : 'textSecondary'} />
          {active > 0 && (
            <View style={[styles.count, { backgroundColor: theme.primary }]}>
              <ThemedText type="caption" themeColor="onPrimary" tabular>
                {String(active)}
              </ThemedText>
            </View>
          )}
        </Pressable>
      </View>
      {open && (
        <View style={styles.panel}>
          {years.length > 0 && (
            <ChipSelect
              label={STORY_STRINGS.search.years}
              options={years.map((year) => ({ value: String(year), label: String(year) }))}
              value={filter.year !== null ? String(filter.year) : null}
              onChange={(year) => onChange(withYear(filter, Number(year)))}
            />
          )}
          {months.length > 0 && (
            <ChipSelect
              label={STORY_STRINGS.search.months}
              options={months.map((month) => ({ value: String(month), label: monthName(month) }))}
              value={filter.month !== null ? String(filter.month) : null}
              onChange={(month) => onChange(withMonth(filter, Number(month)))}
            />
          )}
          <ChipSelect
            multiple
            label={STORY_STRINGS.search.show}
            options={chips.map((chip) => ({ value: chip, label: STORY_STRINGS.search.chips[chip] }))}
            value={filter.chips}
            onChange={(next) => onChange({ ...filter, chips: next })}
            wrap
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  field: {
    flex: 1,
  },
  searchGlyph: {
    width: MinTouchSize,
    alignItems: 'center',
  },
  filterButton: {
    width: InputHeight,
    height: InputHeight,
    borderRadius: Radius.input,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  count: {
    position: 'absolute',
    top: Spacing.one,
    right: Spacing.one,
    minWidth: 18,
    height: 18,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    gap: Spacing.three,
  },
});
