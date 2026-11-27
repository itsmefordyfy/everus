import { router, Stack, usePreventRemove, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type HostInstance } from 'react-native';

import { EntryTypeSwitch, type EntryCarry } from '@/components/entry-type-switch';
import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { SplitColumns } from '@/components/split-columns';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { DateField } from '@/components/ui/date-field';
import { Divider } from '@/components/ui/divider';
import { FormSection } from '@/components/ui/form-section';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { PickerRow } from '@/components/ui/picker-row';
import { Screen, type ScreenHandle } from '@/components/ui/screen';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { SharingChoice } from '@/components/ui/sharing-choice';
import { Toggle } from '@/components/ui/toggle';
import { Fonts, IconSize, InputHeight, Spacing, Typography } from '@/constants/theme';
import { KIND_ICONS, kindOf, useMilestones } from '@/features/milestones';
import { useCouple, useMyMemberId } from '@/features/couple';
import { canChooseSharing } from '@/lib/sharing';
import { notifyPartner } from '@/features/notify';
import { noteMilestone } from '@/features/review';
import { FREE_LIMITS, LockedRow, ProNote, useRequirePlus } from '@/features/subscription';
import { liveCount } from '@/db/read';
import { useTheme } from '@/hooks/use-theme';
import { useTwoUp } from '@/hooks/use-two-up';
import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { track } from '@/lib/analytics';
import { formatDate, todayISO } from '@/lib/calendar';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { cameraAllowed, discardMedia, pickMedia, type PickedMedia } from '@/lib/media';
import { NO_METADATA, summarizePhotos } from '@/lib/photo-metadata';
import { nameThePlace } from '@/lib/reverse-geocode';

import { discardKept, keepDraftMedia } from '../api/keep-media';
import { createAlbum, readMemoryAlbumIds, saveMemory } from '../api/story-data';
import { useAlbumSummaries, useMemoryDetail } from '../hooks/use-story';
import {
  applyPhotoHints,
  CAPTION_MAX,
  choiceFromWho,
  draftFromMemory,
  emptyDraft,
  hasErrors,
  isDraftDirty,
  planMemorySave,
  PLACE_MAX,
  reorderByKeys,
  TITLE_MAX,
  validateMemoryDraft,
  whoFromChoice,
  type DraftMedia,
  type KeptMedia,
  type MemoryDraft,
  type MemoryErrors,
  type PhotoHintNote,
  type PhotoHints,
  type SavedMemoryParts,
  type WhoChoice,
} from '../lib/memory-form';
import { sheetHeaderOptions } from '../navigation';
import { STORY_STRINGS } from '../strings';
import { AlbumNameDialog } from './album-name-dialog';
import { PlaceFactRow } from './place-fact-row';
import { MemoryMediaBlock } from './memory-media-block';

const NO_PARTS: SavedMemoryParts = { media: [], albumIds: [] };

/**
 * Something the route puts under the caption (Evy's "write it" helper): it gets what the person has filled in and the caption's
 * words, and can change them. A slot, not an import, because Evy's feature itself reads the story (no import cycle).
 */
export type CaptionHelperSlot = (props: { facts: string; body: string; onChangeBody: (text: string) => void }) => ReactNode;

export type NewMemoryScreenProps = {
  captionHelper?: CaptionHelperSlot;
  /** Given by the host that swaps this form for the milestone form inside the same sheet; without it the choice isn't offered. */
  onSwitch?: (carry: EntryCarry) => void;
  /** Filled from a plan that happened (`/memory/new?fromPlan=&title=&date=&place=`, Plans' "Turn into a memory"). */
  fromPlan?: string | null;
  title?: string | null;
  date?: string | null;
  place?: string | null;
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * New memory: a fresh form with its own id (made once, so a double-tapped Save writes one memory). On Free with the
 * story at its limit the paywall takes its place (the memories already saved stay as they are).
 */
export function NewMemoryScreen({ fromPlan = null, title, date, place, captionHelper, onSwitch }: NewMemoryScreenProps = {}) {
  const [memoryId] = useState(newId);
  const [initial] = useState(() => {
    const today = todayISO();
    const day = date && ISO_DAY.test(date) && date <= today ? date : today;
    return { ...emptyDraft(today), title: (title ?? '').slice(0, TITLE_MAX), happenedOn: day, placeName: (place ?? '').slice(0, PLACE_MAX) };
  });
  const gate = useRequirePlus();
  const count = useDbQuery(queryKeys.memoryCount, (db) => liveCount('memories', {}, db));
  // Decided once, when the form opens with the count known: saving this memory mustn't swap the form for the paywall.
  const [over, setOver] = useState<boolean | null>(null);
  if (over === null && count.data !== undefined && !gate.plan.loading) setOver(!gate.hasRoom('memories', count.data));
  useEffect(() => {
    if (over) router.replace('/paywall?reason=memories' as Href);
  }, [over]);
  if (over) return null;
  return <MemoryForm memoryId={memoryId} initial={initial} saved={NO_PARTS} isNew fromPlanId={fromPlan} captionHelper={captionHelper} onSwitch={onSwitch} />;
}

/** Edit memory: the saved memory loaded into the form. */
export function EditMemoryScreen({ memoryId, captionHelper }: { memoryId: string; captionHelper?: CaptionHelperSlot }) {
  const detail = useMemoryDetail(memoryId);
  const me = useMyMemberId();
  const [start, setStart] = useState<{ initial: MemoryDraft; saved: SavedMemoryParts } | null>(null);
  const [failed, setFailed] = useState(false);

  // The form starts from the memory once; later refetches (a sync) don't reset what's being typed.
  useEffect(() => {
    if (start || !detail.data) return;
    const { memory, media } = detail.data;
    let current = true;
    readMemoryAlbumIds(memoryId)
      .then((albumIds) => {
        if (current) setStart({ initial: draftFromMemory(memory, media, albumIds), saved: { media, albumIds } });
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [detail.data, memoryId, start]);

  const header = <Stack.Screen options={sheetHeaderOptions(STORY_STRINGS.form.editTitle, () => router.back(), STORY_STRINGS.form.cancel)} />;
  if (detail.isError || failed) {
    return (
      <>
        {header}
        <ErrorState illustration={<Evy pose="sorry" size={120} />} onRetry={() => void detail.refetch().then(() => setFailed(false))} />
      </>
    );
  }
  if (detail.isPending || (detail.data && !start)) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (!detail.data || !start) {
    return (
      <>
        {header}
        <NotFoundState icon="images" title={STORY_STRINGS.detail.notFoundTitle} message={STORY_STRINGS.detail.notFoundMessage} />
      </>
    );
  }
  return <MemoryForm memoryId={memoryId} initial={start.initial} saved={start.saved} isNew={false} createdBy={detail.data.addedBy} sharingLocked={!canChooseSharing(detail.data.memory, me)} captionHelper={captionHelper} />;
}

type MemoryFormProps = {
  memoryId: string;
  initial: MemoryDraft;
  saved: SavedMemoryParts;
  isNew: boolean;
  /** The plan this memory comes from: its `memory_id` is set in the same save. */
  fromPlanId?: string | null;
  /** The partner added it: only they may change who sees it. */
  sharingLocked?: boolean;
  /** Who added the memory being edited (member id); a new memory is the phone's own. Decides what "Me" means in "Who's in the photos". */
  createdBy?: string | null;
  captionHelper?: CaptionHelperSlot;
  onSwitch?: (carry: EntryCarry) => void;
};

const fieldError = <K extends keyof MemoryErrors>(field: K, errors: MemoryErrors): string | null => {
  const code = errors[field];
  if (!code) return null;
  const messages: Partial<Record<string, string>> = STORY_STRINGS.form.errors[field];
  return messages[code] ?? null;
};

const toDraftMedia = (picked: PickedMedia): DraftMedia => ({
  id: newId(),
  kind: picked.kind,
  uri: picked.uri,
  thumbUri: null,
  width: picked.width ?? null,
  height: picked.height ?? null,
  durationMs: picked.durationMs ?? null,
  saved: false,
});

/**
 * The add/edit memory form: photos and videos (library or camera, reorder, remove), title, caption, day, place,
 * favorite, albums (with a new one made inline) and a linked milestone. Save keeps the picked files, then writes the
 * memory and its rows in one transaction; closing with changes asks first.
 */
function MemoryForm({ memoryId, initial, saved, isNew, fromPlanId = null, sharingLocked = false, createdBy = null, captionHelper, onSwitch }: MemoryFormProps) {
  const gate = useRequirePlus();
  const couple = useCouple();
  const me = useMyMemberId();
  const theme = useTheme();
  const twoUp = useTwoUp();
  const videosAllowed = gate.allowed('videos');
  const albumsAllowed = gate.allowed('albums');
  const today = todayISO();
  const screen = useRef<ScreenHandle>(null);
  const titleRef = useRef<HostInstance>(null);
  const dateRef = useRef<HostInstance>(null);
  const kept = useRef<Record<string, KeptMedia>>({});
  const newAlbumId = useRef(newId());
  const albums = useAlbumSummaries();
  const milestones = useMilestones();

  const [draft, setDraft] = useState(initial);
  // What a picked photo may fill in: never a day or place the owner set, typed, or an earlier photo already filled.
  // An edit never takes its day or place from new photos, and a day that came from a plan stays.
  const locked = useRef({ date: !isNew || !!fromPlanId, place: !isNew || initial.placeName.trim() !== '' });
  // The latest draft for the async photo suggestion (the geocoder answers after the form may have changed).
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  });
  const [photoNote, setPhotoNote] = useState<PhotoHintNote | null>(null);
  const [errors, setErrors] = useState<MemoryErrors>({});
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [mediaProblem, setMediaProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [naming, setNaming] = useState(false);
  const [pickingMilestone, setPickingMilestone] = useState(false);
  // `leaving` lets the close guard go (a discard or a finished save); `savedOk` then closes the sheet.
  const [leaving, setLeaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [discardAsk, setDiscardAsk] = useState<(() => void) | null>(null);

  const dirty = isDraftDirty(initial, draft);
  const shownErrors = showErrors ? errors : {};

  usePreventRemove(dirty && !leaving, ({ repeat }) => setDiscardAsk(() => repeat));

  // Closes once the guard above has let go (a render after `leaving`).
  useEffect(() => {
    if (savedOk) router.back();
  }, [savedOk]);

  const update = (patch: Partial<MemoryDraft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (showErrors) setErrors(validateMemoryDraft(next, today));
  };

  const addMedia = async (source: 'library' | 'camera') => {
    setMediaProblem(null);
    // Free: photos only, four per memory (a memory with more from a Plus time keeps them; it just can't add).
    if (!gate.requireRoom('photosPerMemory', draft.media.length)) return;
    const room = gate.hasRoom('photosPerMemory', Number.MAX_SAFE_INTEGER) ? undefined : FREE_LIMITS.photosPerMemory - draft.media.length;
    try {
      if (source === 'camera' && !(await cameraAllowed())) {
        setMediaProblem(STORY_STRINGS.form.cameraDenied);
        return;
      }
      const picked = await pickMedia(source, { multiple: source === 'library', videos: videosAllowed, limit: room, metadata: true });
      if (!picked) return;
      const allowed = picked.filter((item) => videosAllowed || item.kind === 'photo').slice(0, room);
      setDraft((current) => ({ ...current, media: [...current.media, ...allowed.map(toDraftMedia)] }));
      void suggestFromPhotos(allowed);
    } catch {
      setMediaProblem(STORY_STRINGS.form.pickFailed);
    }
  };

  /**
   * The day and place the new photos say they were taken, filled in where the owner hasn't spoken. Everything runs on
   * the phone; a photo that says nothing (a screenshot) or a place that can't be named just suggests less. Never throws:
   * the photos were added either way.
   */
  const suggestFromPhotos = async (items: readonly PickedMedia[]) => {
    try {
      const summary = summarizePhotos(
        items.filter((item) => item.kind === 'photo').map((item) => item.metadata ?? NO_METADATA),
        today,
      );
      if (summary.takenOn === null && summary.lat === null) return;
      const wantsPlace = !locked.current.place && summary.lat !== null && summary.lng !== null && draftRef.current.placeName.trim() === '';
      const placeName = wantsPlace ? await nameThePlace(summary.lat as number, summary.lng as number) : '';
      const hints: PhotoHints = { ...summary, placeName };
      // Read after the geocoder answered: the owner may have typed a place or picked a day meanwhile.
      const lockedNow = { ...locked.current };
      const result = applyPhotoHints(draftRef.current, hints, lockedNow, today);
      // Nothing changed (the owner already said it all, or the photo says nothing new): leave the form alone.
      if (result.draft === draftRef.current) return;
      locked.current = { date: lockedNow.date || result.filled.date, place: lockedNow.place || result.filled.place };
      setDraft((current) => applyPhotoHints(current, hints, lockedNow, today).draft);
      if (result.note) setPhotoNote(result.note);
    } catch {
      // A suggestion is a nicety: the photos are already in the form.
    }
  };

  const removeMedia = (id: string) => {
    tapFeedback();
    // A picked file already kept by a failed Save goes now; a saved one goes when the edit is saved.
    const file = kept.current[id];
    if (file) {
      discardMedia(file.uri);
      discardMedia(file.thumbUri);
      delete kept.current[id];
    }
    setDraft((current) => {
      const media = current.media.filter((item) => item.id !== id);
      // Every coordinate a memory holds came from a photo, so with no photo left there is no place to pin.
      const photos = media.some((item) => item.kind === 'photo');
      return { ...current, media, ...(photos ? {} : { lat: null, lng: null }) };
    });
  };

  const save = async () => {
    const found = validateMemoryDraft(draft, today);
    setErrors(found);
    setShowErrors(true);
    if (hasErrors(found)) {
      screen.current?.reveal(found.title ? titleRef.current : found.happenedOn ? dateRef.current : null);
      return;
    }
    setSaving(true);
    setSaveError(false);
    try {
      const pending = draft.media.filter((item) => !item.saved && !kept.current[item.id]);
      if (pending.length) setProgress({ done: 0, total: pending.length });
      for (const [index, item] of pending.entries()) {
        kept.current[item.id] = await keepDraftMedia(item);
        setProgress({ done: index + 1, total: pending.length });
      }
      await saveMemory(planMemorySave(memoryId, draft, kept.current, saved), { discard: discardMedia, fromPlanId, milestoneBefore: initial.milestoneId });
      if (isNew) noteMilestone('memory_saved', memoryId);
      if (isNew) track('memory_added', { photo_count: draft.media.filter((item) => item.kind === 'photo').length, video_count: draft.media.filter((item) => item.kind === 'video').length, shared: draft.shared, from_plan: !!fromPlanId });
      // The partner sees it on their next sync: a short push says so (never waited on, never a reason to fail).
      // Only what the partner can see tells them: an "Only me" memory never sends a notification. Switching a memory to shared
      // makes it new to them.
      if (draft.shared && (isNew || !initial.shared)) void notifyPartner('memory', { url: `/memory/${memoryId}` });
      // Photos or videos added to a memory that already existed tell the partner too.
      else if (draft.shared && pending.length > 0) void notifyPartner('media', { url: `/memory/${memoryId}` });
      // Files kept for items taken out before this Save are no one's.
      const inDraft = new Set(draft.media.map((item) => item.id));
      discardKept(Object.fromEntries(Object.entries(kept.current).filter(([id]) => !inDraft.has(id))));
      kept.current = {};
      successFeedback();
      setLeaving(true);
      setSavedOk(true);
    } catch {
      setSaveError(true);
      setSaving(false);
    } finally {
      setProgress(null);
    }
  };

  const partnerName = couple.status === 'linked' ? (couple.partner?.name ?? null) : null;
  const iAmCreator = !createdBy || createdBy === me;
  const milestone = milestones.data?.find((item) => item.id === draft.milestoneId) ?? null;
  const albumOptions = (albums.data ?? []).map((album) => ({ value: album.id, label: album.title }));

  const media = (
    <View style={styles.column}>
      <MemoryMediaBlock
        media={draft.media}
        onAdd={(source) => void addMedia(source)}
        onReorder={(ids) => setDraft((current) => ({ ...current, media: reorderByKeys(current.media, ids) }))}
        onRemove={removeMedia}
        onDragStateChange={setDragging}
      />
      {draft.media.length > 1 && (
        <ThemedText type="caption" themeColor="textSecondary">
          {STORY_STRINGS.form.mediaHint}
        </ThemedText>
      )}
      {!videosAllowed && <ProNote text={STORY_STRINGS.form.freeMediaHint(FREE_LIMITS.photosPerMemory)} />}
      {mediaProblem && <Notice tone="warning" message={mediaProblem} />}
      {photoNote && <Notice tone="info" message={STORY_STRINGS.form.photoNotes[photoNote]} />}
    </View>
  );

  const details = (
    <View style={styles.column}>
      {/* The words: a title that reads like a heading and a few lines under it, on one card, no grey slabs. */}
      <Card style={styles.words}>
        <View ref={titleRef} style={styles.titleBlock}>
          <TextInput
            accessibilityLabel={STORY_STRINGS.form.title}
            placeholder={STORY_STRINGS.form.titleHeading}
            placeholderTextColor={theme.textTertiary}
            selectionColor={theme.primary}
            cursorColor={theme.primary}
            value={draft.title}
            onChangeText={(title) => update({ title })}
            maxLength={TITLE_MAX + 20}
            autoCapitalize="sentences"
            returnKeyType="next"
            multiline
            submitBehavior="blurAndSubmit"
            style={[styles.titleInput, { color: theme.text }]}
          />
          {fieldError('title', shownErrors) && (
            <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
              {fieldError('title', shownErrors)}
            </ThemedText>
          )}
        </View>
        <Divider />
        <TextField
          label={STORY_STRINGS.form.caption}
          labelHidden
          bare
          placeholder={STORY_STRINGS.form.captionWrite}
          value={draft.caption}
          onChangeText={(caption) => update({ caption })}
          error={fieldError('caption', shownErrors)}
          maxLength={CAPTION_MAX + 50}
          multiline
        />
      </Card>
      {captionHelper?.({
        facts: [draft.title.trim() && `Title: ${draft.title.trim()}.`, draft.happenedOn && `Day: ${draft.happenedOn}.`, draft.placeName.trim() && `Place: ${draft.placeName.trim()}.`].filter(Boolean).join(' '),
        body: draft.caption,
        onChangeBody: (caption) => update({ caption }),
      })}

      {/* The facts as compact rows in one card: when, where, favorite, milestone. */}
      <Card padded={false}>
        <View ref={dateRef} style={styles.factRow}>
          <Icon name="calendar" size={FACT_ICON} color="textSecondary" />
          <DateField
            bare
            style={styles.flex}
            label={STORY_STRINGS.form.date}
            placeholder={STORY_STRINGS.form.datePlaceholder}
            value={draft.happenedOn}
            onChange={(happenedOn) => {
              locked.current = { ...locked.current, date: true };
              setPhotoNote(null);
              update({ happenedOn: happenedOn ?? today });
            }}
            maximumDate={today}
            error={fieldError('happenedOn', shownErrors)}
          />
        </View>
        <Divider startInset={FACT_TEXT_INSET} />
        <PlaceFactRow
          value={draft.placeName}
          onChangeText={(placeName) => {
            // The coordinates are the photo's own, so retyping the name (a label) leaves them: the pin stays where the photo was taken.
            locked.current = { ...locked.current, place: true };
            setPhotoNote(null);
            update({ placeName });
          }}
          maxLength={PLACE_MAX + 20}
          // A place with coordinates (from the photo) is fixed; with none, the owner types it.
          locked={draft.lat !== null && draft.lng !== null && draft.placeName.trim() !== ''}
        />
        {fieldError('placeName', shownErrors) && (
          <ThemedText type="caption" themeColor="danger" style={styles.rowError}>
            {fieldError('placeName', shownErrors)}
          </ThemedText>
        )}
        <Divider startInset={FACT_TEXT_INSET} />
        <View style={styles.factRow}>
          <Icon name="heart" size={FACT_ICON} color={draft.isFavorite ? 'primaryText' : 'textSecondary'} filled={draft.isFavorite} />
          <View style={styles.flex}>
            <ThemedText type="label" themeColor="textSecondary">
              {STORY_STRINGS.form.favorite}
            </ThemedText>
            <ThemedText type="caption" themeColor="textTertiary">
              {STORY_STRINGS.form.favoriteHint}
            </ThemedText>
          </View>
          <Toggle value={draft.isFavorite} onValueChange={(isFavorite) => update({ isFavorite })} accessibilityLabel={STORY_STRINGS.form.favorite} />
        </View>
        <Divider startInset={FACT_TEXT_INSET} />
        <View style={styles.factRow}>
          <Icon name="calendar-heart" size={FACT_ICON} color="textSecondary" />
          <PickerRow
            bare
            style={styles.flex}
            label={STORY_STRINGS.form.milestoneLabel}
            text={milestone ? milestone.title : null}
            placeholder={STORY_STRINGS.form.milestoneNone}
            onPress={() => setPickingMilestone(true)}
            clearLabel={STORY_STRINGS.form.milestoneNone}
            onClear={() => update({ milestoneId: null })}
            disabled={(milestones.data?.length ?? 0) === 0}
            hint={(milestones.data?.length ?? 0) === 0 ? STORY_STRINGS.form.milestoneEmpty : undefined}
          />
        </View>
      </Card>

      {partnerName && (draft.who !== null || draft.media.some((item) => item.kind === 'photo')) && (
        <FormSection title={STORY_STRINGS.form.whoSection} footer={STORY_STRINGS.form.whoHint}>
          <ChipSelect<WhoChoice>
            wrap
            options={[
              { value: 'me', label: STORY_STRINGS.form.whoMe, icon: 'user-round' },
              { value: 'partner', label: partnerName, icon: 'user-round' },
              { value: 'both', label: STORY_STRINGS.form.whoBoth, icon: 'users-round' },
            ]}
            value={choiceFromWho(draft.who, iAmCreator)}
            // Tapping the chosen chip again clears it: "not said" is a fine answer.
            onChange={(choice) => update({ who: choice === choiceFromWho(draft.who, iAmCreator) ? null : whoFromChoice(choice, iAmCreator) })}
          />
        </FormSection>
      )}

      <FormSection title={STORY_STRINGS.form.sharingSection}>
        <SharingChoice shared={draft.shared} onChange={(shared) => update({ shared })} partnerName={couple.status === 'linked' ? (couple.partner?.name ?? null) : null} locked={sharingLocked} />
      </FormSection>

      <FormSection title={STORY_STRINGS.form.albumsSection}>
        {!albumsAllowed && albumOptions.length === 0 ? (
          <LockedRow title={STORY_STRINGS.form.albumsSection} subtitle={STORY_STRINGS.form.albumsLocked} onPress={() => gate.requirePlus('albums')} />
        ) : albumOptions.length > 0 ? (
          <ChipSelect multiple wrap options={albumOptions} value={draft.albumIds} onChange={(albumIds) => update({ albumIds })} />
        ) : (
          <ThemedText type="secondary" themeColor="textSecondary">
            {STORY_STRINGS.form.noAlbums}
          </ThemedText>
        )}
        {(albumsAllowed || albumOptions.length > 0) && (
          <Button
            title={STORY_STRINGS.form.newAlbum}
            icon="plus"
            variant="ghost"
            size="small"
            locked={!albumsAllowed}
            style={styles.start}
            onPress={() =>
              gate.requirePlus('albums', () => {
                newAlbumId.current = newId();
                setNaming(true);
              })
            }
          />
        )}
      </FormSection>
    </View>
  );

  return (
    <>
      <Stack.Screen options={sheetHeaderOptions(isNew ? STORY_STRINGS.form.newTitle : STORY_STRINGS.form.editTitle, () => router.back(), STORY_STRINGS.form.cancel)} />
      <Screen
        ref={screen}
        scrollEnabled={!dragging}
        footer={
          <View style={styles.footer}>
            {saveError && <Notice tone="danger" message={STORY_STRINGS.form.saveFailed} />}
            {progress && (
              <ThemedText type="caption" themeColor="textSecondary" style={styles.center} accessibilityLiveRegion="polite">
                {STORY_STRINGS.form.keepingMedia(progress.done, progress.total)}
              </ThemedText>
            )}
            <Button title={STORY_STRINGS.form.save} loading={saving} onPress={() => void save()} />
          </View>
        }>
        {/* A new one can still become a milestone: the choice is the first thing in the form, and what is typed goes with it. */}
        {isNew && onSwitch && <EntryTypeSwitch value="memory" onChange={() => onSwitch({ title: draft.title.trim() || null, date: draft.happenedOn || null })} />}
        {twoUp ? (
          <SplitColumns gap={Spacing.four} columnStyle={styles.column} left={media} right={details} />
        ) : (
          <>
            {media}
            {details}
          </>
        )}
      </Screen>

      <AlbumNameDialog
        visible={naming}
        title={STORY_STRINGS.albums.nameTitle}
        confirmLabel={STORY_STRINGS.albums.create}
        onSubmit={async (name, shared) => {
          const id = newAlbumId.current;
          await createAlbum(id, name, shared);
          setDraft((current) => ({ ...current, albumIds: current.albumIds.includes(id) ? current.albumIds : [...current.albumIds, id] }));
          setNaming(false);
        }}
        onCancel={() => setNaming(false)}
      />
      <ActionSheet
        visible={pickingMilestone}
        title={STORY_STRINGS.form.milestonePick}
        options={[
          { label: STORY_STRINGS.form.milestoneNone, onPress: () => update({ milestoneId: null }) },
          ...(milestones.data ?? []).map((item) => ({ label: `${item.title} · ${formatDate(item.date)}`, icon: KIND_ICONS[kindOf(item.kind)], onPress: () => update({ milestoneId: item.id }) })),
        ]}
        onClose={() => setPickingMilestone(false)}
      />
      <ConfirmationDialog
        visible={discardAsk !== null}
        title={isNew ? STORY_STRINGS.form.discardTitle : STORY_STRINGS.form.discardEditTitle}
        message={STORY_STRINGS.form.discardMessage}
        confirmLabel={STORY_STRINGS.form.discard}
        cancelLabel={STORY_STRINGS.form.keepEditing}
        destructive
        onConfirm={() => {
          const leave = discardAsk;
          setDiscardAsk(null);
          // Files kept by a Save that then failed were never used by a row.
          discardKept(kept.current);
          kept.current = {};
          setLeaving(true);
          leave?.();
        }}
        onCancel={() => setDiscardAsk(null)}
      />
    </>
  );
}

const FACT_ICON = IconSize.medium;
/** Where a fact row's text starts (side padding, icon, gap), so the dividers and errors line up with it. */
const FACT_TEXT_INSET = Spacing.three + FACT_ICON + Spacing.three;

const styles = StyleSheet.create({
  footer: {
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  column: {
    gap: Spacing.four,
  },
  flex: {
    flex: 1,
  },
  words: {
    gap: Spacing.two,
  },
  titleBlock: {
    gap: Spacing.one,
  },
  // The title reads like the memory's heading: Playfair at the title size, no box.
  titleInput: {
    ...Typography.title,
    fontFamily: Fonts.serif,
    paddingVertical: Spacing.one,
    paddingHorizontal: 0,
  },
  // Every fact row the same: an icon, the label, the value at the end, with the card's own side padding (the bare date
  // and picker rows have none, which left When and Linked milestone touching the card's edge).
  factRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: InputHeight + Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  rowError: {
    paddingLeft: FACT_TEXT_INSET,
    paddingRight: Spacing.three,
    paddingBottom: Spacing.two,
  },
  start: {
    alignSelf: 'flex-start',
  },
});
