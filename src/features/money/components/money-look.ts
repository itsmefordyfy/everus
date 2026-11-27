import type { IconName } from '@/components/ui/icon';
import type { ThemeColor } from '@/constants/theme';

import type { BudgetCategory } from '../lib/forms';

/** An icon per budget category, for expenses and the budget form. */
export const CATEGORY_ICONS: Record<BudgetCategory, IconName> = {
  dates: 'heart',
  food: 'utensils',
  travel: 'plane',
  gifts: 'gift',
  home: 'house',
  fun: 'sparkles',
  other: 'wallet',
};

/**
 * A color per category for the month's stacked bar and its legend: the brand's own fills, told apart by hue and
 * lightness, never by red and green alone (the legend names each one).
 */
export const CATEGORY_TINTS: Record<BudgetCategory | 'none' | 'rest', ThemeColor> = {
  dates: 'primary',
  food: 'warning',
  travel: 'mauve',
  gifts: 'dustyPink',
  home: 'success',
  fun: 'softRose',
  other: 'textTertiary',
  none: 'textTertiary',
  rest: 'border',
};
