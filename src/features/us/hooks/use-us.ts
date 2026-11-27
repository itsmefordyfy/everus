import { useEffect, useRef, useState } from 'react';

import { liveRow, liveRows } from '@/db/read';
import { COUPLE_PROFILE_ID, type CoupleProfileRow, type PersonRow } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { useCouple, useMyMemberId, useSyncStatus } from '@/features/couple';
import { clearPartnerNameHint, partnerDisplayName, partnerNameHint, partnerPhotoHint, setPartnerPhotoHint } from '@/features/onboarding';
import { localDay } from '@/lib/dates';
import { discardMedia, mediaUri } from '@/lib/media';
import { useAppDispatch } from '@/store/hooks';
import { accentChanged, appearanceChanged, initialSettingsState, journalLockChanged, onboardedChanged, pushPrefChanged, questionReminderChanged, type PushPrefKey } from '@/store/settings-slice';

import { connectedSince, isArchivePending, markArchivePending, noteConnected } from '../lib/link-memory';
import { agoParts } from '../lib/qr-path';
import { hasEarlierSharedStory } from '../api/local-reset';
import { US_STRINGS } from '../strings';

export type PeopleView = {
  me: PersonRow | null;
  /** The partner's row while connected (theirs, or the placeholder linking makes until theirs arrives). */
  partner: PersonRow | null;
  /** What to call the partner: their real name while connected, else the hint typed in onboarding, else null. */
  partnerName: string | null;
  /** The partner's photo chosen in onboarding, until they are connected with their own. */
  partnerPhoto: string | null;
  linked: boolean;
  loading: boolean;
  error: boolean;
  refetch: () => void;
};

/** Me and my partner, from the local `people` table (which works before and after linking). */
export function usePeopleView(): PeopleView {
  const couple = useCouple();
  const myId = useMyMemberId();
  const people = useDbQuery(['us', 'people'], (db) => liveRows('people', { orderBy: 'created_at' }, db));
  const linked = couple.status === 'linked';
  const rows = people.data ?? [];
  const me = rows.find((row) => row.id === myId) ?? null;
  const partner = linked ? (rows.find((row) => row.id === couple.partner?.memberId) ?? null) : null;
  const realName = linked ? (partner?.display_name ?? couple.partner?.name ?? null) : null;
  // Once the partner is really here, the name typed in onboarding has done its job.
  useEffect(() => {
    if (linked) {
      clearPartnerNameHint();
      const hint = partnerPhotoHint();
      if (hint) {
        discardMedia(hint);
        setPartnerPhotoHint(null);
      }
    }
  }, [linked]);
  return {
    me,
    partner,
    partnerName: partnerDisplayName(realName, linked ? null : partnerNameHint()),
    partnerPhoto: linked ? null : mediaUri(partnerPhotoHint()),
    linked,
    loading: people.isPending,
    error: people.isError,
    refetch: () => void people.refetch(),
  };
}

/** The couple's single profile row (start date, title, cover); null before anything was saved. */
export function useCoupleProfile() {
  return useDbQuery<CoupleProfileRow | null>(['us', 'couple-profile'], (db) => liveRow('couple_profile', COUPLE_PROFILE_ID, db));
}

/**
 * Whether Connect must first offer "Start a new story": this phone isn't connected and holds a story shared in an
 * earlier connection (the flag set on unlink, or rows from another member, which also covers a partner who unlinked
 * while this phone was closed). Never while connected. `checking` until the database answered.
 */
export function useEarlierStory(): { pending: boolean; checking: boolean } {
  const couple = useCouple();
  const myId = useMyMemberId();
  const solo = couple.status !== 'linked';
  const found = useDbQuery(['us', 'earlier-story', myId], (db) => hasEarlierSharedStory(db, myId), { enabled: solo });
  // Read, never written from here: a stale "found" right after Start fresh would otherwise set the flag again.
  const flagged = isArchivePending();
  if (!solo) return { pending: false, checking: false };
  return { pending: flagged || found.data === true, checking: !flagged && found.isPending };
}

/**
 * Notices this phone going from connected to alone (the partner unlinked, seen by a refresh or a sync) and marks the
 * archive, and notes the day a connection was first seen. Mounted by the Us tab and the Connect screens.
 */
export function useConnectionWatch(): void {
  const couple = useCouple();
  const previous = useRef(couple.status);
  useEffect(() => {
    if (previous.current === 'linked' && couple.status === 'solo') markArchivePending();
    previous.current = couple.status;
    if (couple.status === 'linked' && couple.coupleId) noteConnected(couple.coupleId, localDay(new Date()));
  }, [couple.status, couple.coupleId]);
}

/** The day this phone first saw the current connection (`YYYY-MM-DD`), or null. */
export function useConnectedSince(): string | null {
  const couple = useCouple();
  return couple.status === 'linked' && couple.coupleId ? connectedSince(couple.coupleId) : null;
}

export type SyncLine = { text: string; tone: 'quiet' | 'active' | 'warning' };

/** The one quiet line under the couple header: alone, sharing, up to date, offline, paused, or edits to look at. */
export function useSyncLine(): SyncLine {
  const couple = useCouple();
  const sync = useSyncStatus();
  const S = US_STRINGS.sync;
  // Re-render each minute so "2 min ago" moves on.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  if (couple.status !== 'linked') return { text: S.solo, tone: 'quiet' };
  if (sync.conflicts > 0) return { text: S.conflicts(sync.conflicts), tone: 'warning' };
  if (sync.phase === 'syncing') return { text: S.syncing, tone: 'active' };
  if (sync.phase === 'offline') return { text: S.offline, tone: 'warning' };
  if (sync.phase === 'error') return { text: S.error, tone: 'warning' };
  if (!sync.lastSyncedAt) return { text: S.synced, tone: 'quiet' };
  const ago = agoParts(sync.lastSyncedAt, now);
  const when = ago.unit === 'now' ? S.justNow : ago.unit === 'minutes' ? S.minutesAgo(ago.value) : ago.unit === 'hours' ? S.hoursAgo(ago.value) : S.daysAgo(ago.value);
  return { text: S.syncedAgo(when), tone: 'quiet' };
}

/** Puts every setting back to its default (Delete everything), so the next launch is a fresh install. */
export function useResetSettings(): () => void {
  const dispatch = useAppDispatch();
  return () => {
    dispatch(accentChanged(initialSettingsState.accent));
    dispatch(appearanceChanged(initialSettingsState.appearance));
    dispatch(questionReminderChanged(initialSettingsState.questionReminder));
    for (const key of Object.keys(initialSettingsState.pushPrefs) as PushPrefKey[]) dispatch(pushPrefChanged({ key, value: initialSettingsState.pushPrefs[key] }));
    dispatch(journalLockChanged(initialSettingsState.journalLock));
    dispatch(onboardedChanged(false));
  };
}
