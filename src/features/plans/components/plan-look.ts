import type { IconName } from '@/components/ui/icon';
import type { ThemeColor } from '@/constants/theme';
import type { PlanKind, PlanStatus, PlanVote } from '@/db/schema';
import { localDay } from '@/lib/dates';

import type { IdeaCategory } from '../content/date-ideas';
import type { DayItemType } from '../lib/calendar-days';

/** How plans look: an icon per kind, colors per status and vote, and the phone's own date words. */

export const KIND_ICONS: Record<PlanKind, IconName> = {
  date_idea: 'lightbulb',
  wishlist: 'gift',
  bucket: 'star',
  travel: 'plane',
  goal: 'target',
};

export const STATUS_TONES: Record<PlanStatus, { color: ThemeColor; background: ThemeColor }> = {
  idea: { color: 'textSecondary', background: 'backgroundSelected' },
  planned: { color: 'primary', background: 'primarySoft' },
  done: { color: 'statusOk', background: 'statusOkSoft' },
  skipped: { color: 'textTertiary', background: 'backgroundSelected' },
};

export const VOTE_ICONS: Record<PlanVote, IconName> = { love: 'heart', maybe: 'circle-help', no: 'thumbs-down' };

/** The calendar's dot color for each kind of day item. */
export const DOT_COLORS: Record<DayItemType, ThemeColor> = {
  plan: 'primary',
  milestone: 'mauve',
  anniversary: 'dustyPink',
  birthday: 'warning',
};

export const DAY_ITEM_ICONS: Record<DayItemType, IconName> = {
  plan: 'calendar-heart',
  milestone: 'award',
  anniversary: 'heart',
  birthday: 'cake',
};

export const IDEA_CATEGORY_ICONS: Record<IdeaCategory | 'all', IconName> = {
  all: 'layout-grid',
  home: 'house',
  outdoors: 'sun',
  food: 'utensils',
  culture: 'palette',
  adventure: 'map-pin',
  cozy: 'coffee',
  free: 'hand-heart',
  distance: 'smartphone',
};

/** "Today", "Tomorrow", else the weekday and date the phone's way ("Saturday, 14 June"). */
export function dayWords(iso: string, now: Date, words: { today: string; tomorrow: string }): string {
  const at = new Date(iso);
  const today = localDay(now);
  const day = localDay(at);
  if (day === today) return words.today;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (day === localDay(tomorrow)) return words.tomorrow;
  const sameYear = at.getFullYear() === now.getFullYear();
  return at.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: sameYear ? undefined : 'numeric' });
}

/** The time of day the phone's way ("7:30 PM"). */
export function clockWords(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** The day number and short month for a date block ("14", "Jun"). */
export function dateBlock(iso: string): { day: string; month: string } {
  const at = new Date(iso);
  return { day: String(at.getDate()), month: at.toLocaleDateString(undefined, { month: 'short' }) };
}
