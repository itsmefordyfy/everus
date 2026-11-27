import { COUPLE_PROFILE_ID } from '@/db/schema';
import { removeRow, writeRow, type WriteContext } from '@/db/write';
import { kvGet, kvRemove, kvSet } from '@/lib/kv';
import { myMemberId } from '@/lib/member';

/**
 * What onboarding writes. My `people` row (id = my member id) and the couple's profile row are ordinary shared rows,
 * so they reach the partner once the phones connect. The partner's name typed here is **not** a `people` row: a
 * placeholder row would need re-keying to the partner's real member id on linking, and linking already brings their
 * own row (with the name they chose). It is a hint kept on this phone (`PARTNER_HINT_KEY`), shown until a real partner
 * exists, then dropped.
 */

export const PARTNER_HINT_KEY = 'onboarding:partner-name-hint';
export const PARTNER_PHOTO_HINT_KEY = 'onboarding:partner-photo-hint';
export const NAME_MAX = 60;

/** A name as saved: trimmed, inner runs of spaces made one, at most `NAME_MAX` characters; null when empty. */
export function cleanName(value: string): string | null {
  const name = value.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX).trim();
  return name === '' ? null : name;
}

/** Writes (or renames) my own person. Writing only `display_name` keeps whatever else my row already has. */
export async function saveMyName(name: string, context?: WriteContext): Promise<void> {
  const clean = cleanName(name);
  if (!clean) throw new Error('A name is required');
  await writeRow('people', { id: myMemberId(), display_name: clean }, context);
}

/** The day the story began (`YYYY-MM-DD`) on the couple's single profile row. */
export async function saveStoryStart(startDate: string | null, context?: WriteContext): Promise<void> {
  await writeRow('couple_profile', { id: COUPLE_PROFILE_ID, start_date: startDate }, context);
}

/** Where the two of you are now; the engagement and wedding days follow from it. */
export type RelationshipStatus = 'together' | 'engaged' | 'married';

/** The milestones onboarding writes have fixed ids, so answering again (or going back) updates them, never doubles them. */
export const MILESTONE_IDS = {
  partnerBirthday: 'onboarding-partner-birthday',
  engagement: 'onboarding-engagement',
  wedding: 'onboarding-wedding',
} as const;

/** My own birthday, on my `people` row (my partner gets a heads-up before it once connected). */
export async function saveMyBirthday(date: string | null, context?: WriteContext): Promise<void> {
  await writeRow('people', { id: myMemberId(), birthday: date }, context);
}

/**
 * The partner's birthday as a yearly milestone named for them. It isn't their `people` row for the same reason their
 * name isn't (see above): linking brings their own row. No date removes it.
 */
export async function savePartnerBirthday(name: string | null, date: string | null, context?: WriteContext): Promise<void> {
  if (!date) {
    await removeRow('milestones', MILESTONE_IDS.partnerBirthday, context);
    return;
  }
  const clean = name ? cleanName(name) : null;
  await writeRow(
    'milestones',
    { id: MILESTONE_IDS.partnerBirthday, title: clean ? `${clean}’s birthday` : 'Your partner’s birthday', date, kind: 'birthday', repeats_yearly: 1, remind_days_before: 7, icon: null, note: null, memory_id: null },
    context,
  );
}

const DAY_MILESTONES = {
  engagement: { id: MILESTONE_IDS.engagement, title: 'Engaged', remind: 3 },
  wedding: { id: MILESTONE_IDS.wedding, title: 'Our wedding day', remind: 7 },
} as const;

/** The engagement or wedding day, a yearly milestone (the wedding day is the anniversary counted down to). No date removes it. */
export async function saveMilestoneDate(kind: 'engagement' | 'wedding', date: string | null, context?: WriteContext): Promise<void> {
  const milestone = DAY_MILESTONES[kind];
  if (!date) {
    await removeRow('milestones', milestone.id, context);
    return;
  }
  await writeRow('milestones', { id: milestone.id, title: milestone.title, date, kind, repeats_yearly: 1, remind_days_before: milestone.remind, icon: null, note: null, memory_id: null }, context);
}

/** Choosing a status drops the dates it makes meaningless: "together" has neither, "engaged" has no wedding yet. */
export async function saveRelationshipStatus(status: RelationshipStatus, context?: WriteContext): Promise<void> {
  if (status === 'together') await saveMilestoneDate('engagement', null, context);
  if (status !== 'married') await saveMilestoneDate('wedding', null, context);
}

/** The status the saved dates imply, so a resumed onboarding opens on the right answer. */
export function statusFrom(saved: { engagement: boolean; wedding: boolean }): RelationshipStatus {
  if (saved.wedding) return 'married';
  return saved.engagement ? 'engaged' : 'together';
}

/** The cover photo (a stored `documents://` path, or null to remove it). */
export async function saveCoverPhoto(stored: string | null, context?: WriteContext): Promise<void> {
  await writeRow('couple_profile', { id: COUPLE_PROFILE_ID, cover_photo: stored }, context);
}

export function partnerNameHint(): string | null {
  return kvGet(PARTNER_HINT_KEY);
}

export function setPartnerNameHint(name: string): void {
  const clean = cleanName(name);
  if (clean) kvSet(PARTNER_HINT_KEY, clean);
  else kvRemove(PARTNER_HINT_KEY);
}

export function clearPartnerNameHint(): void {
  kvRemove(PARTNER_HINT_KEY);
}

/**
 * The partner's name to show: their real `people` name once they're connected (and the hint is dropped), else the
 * hint typed in onboarding, else null.
 */
export function partnerDisplayName(realName: string | null | undefined, hint: string | null): string | null {
  const real = realName?.trim();
  return real ? real : hint;
}

/** My profile photo (a stored `documents://` path, or null to remove it), on my own `people` row. */
export async function saveMyPhoto(stored: string | null, context?: WriteContext): Promise<void> {
  await writeRow('people', { id: myMemberId(), photo: stored }, context);
}

/** The partner's photo chosen in onboarding: a hint on this phone like their name, shown until they connect with their own. */
export function partnerPhotoHint(): string | null {
  return kvGet(PARTNER_PHOTO_HINT_KEY);
}

export function setPartnerPhotoHint(stored: string | null): void {
  if (stored) kvSet(PARTNER_PHOTO_HINT_KEY, stored);
  else kvRemove(PARTNER_PHOTO_HINT_KEY);
}
