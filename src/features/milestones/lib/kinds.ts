import type { IconName } from '@/components/ui/icon';
import type { MilestoneKind } from '@/db/schema';

export const MILESTONE_KINDS: readonly MilestoneKind[] = ['first_date', 'anniversary', 'engagement', 'wedding', 'birthday', 'moved_in', 'custom'];

/** One quiet outline glyph per kind (no hearts on every row: the brief). */
export const KIND_ICONS: Record<MilestoneKind, IconName> = {
  first_date: 'coffee',
  anniversary: 'calendar-heart',
  engagement: 'gem',
  wedding: 'flower-2',
  birthday: 'cake',
  moved_in: 'house-heart',
  custom: 'star',
};

/** Kinds that come back every year by nature; a new milestone of one of them starts with "Every year" on. */
const YEARLY_BY_DEFAULT: ReadonlySet<MilestoneKind> = new Set(['first_date', 'anniversary', 'engagement', 'wedding', 'birthday', 'moved_in']);

export function repeatsByDefault(kind: MilestoneKind): boolean {
  return YEARLY_BY_DEFAULT.has(kind);
}

export function isMilestoneKind(value: unknown): value is MilestoneKind {
  return typeof value === 'string' && (MILESTONE_KINDS as readonly string[]).includes(value);
}

/** A row's kind, read defensively (a newer phone may have written one this version doesn't know). */
export function kindOf(value: string): MilestoneKind {
  return isMilestoneKind(value) ? value : 'custom';
}
