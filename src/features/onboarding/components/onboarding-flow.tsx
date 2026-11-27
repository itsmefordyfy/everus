import { router, type Href } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { OptionList } from '@/components/ui/option-list';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { MinTouchSize, Spacing } from '@/constants/theme';
import { liveRow, liveRows } from '@/db/read';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { useTwoUp } from '@/hooks/use-two-up';
import { useViewport } from '@/hooks/use-viewport';
import { useCouple, useLocalMedia, useMyMemberId } from '@/features/couple';
import { track } from '@/lib/analytics';
import { kvGet, kvSet } from '@/lib/kv';
import { todayISO } from '@/lib/calendar';
import { successFeedback } from '@/lib/haptics';
import { discardMedia, keepPhoto, mediaUri, pickMedia } from '@/lib/media';
import { useAppDispatch } from '@/store/hooks';
import { notificationsAllowed } from '@/lib/notifications';
import { onboardedChanged, questionReminderChanged } from '@/store/settings-slice';

import {
  cleanName,
  MILESTONE_IDS,
  partnerNameHint,
  partnerPhotoHint,
  saveCoverPhoto,
  saveMilestoneDate,
  saveMyBirthday,
  saveMyName,
  saveMyPhoto,
  savePartnerBirthday,
  saveRelationshipStatus,
  saveStoryStart,
  setPartnerNameHint,
  setPartnerPhotoHint,
  statusFrom,
  type RelationshipStatus,
} from '../lib/onboarding-data';
import { ONBOARDING_STRINGS as S } from '../strings';
import { ChoiceCard, CoverPicker, FacePicker, PageDots, PrivacyList, StepHeading, WelcomePage } from './onboarding-steps';

const STEPS = ['welcome0', 'welcome1', 'welcome2', 'name', 'birthday', 'together', 'partner', 'partnerBirthday', 'date', 'status', 'statusDate', 'faces', 'photo', 'connect', 'privacy', 'notifications', 'done'] as const;
type Step = (typeof STEPS)[number];

/** The steps after the welcome that show the progress bar. */
const FORM_STEPS: readonly Step[] = ['name', 'birthday', 'together', 'partner', 'partnerBirthday', 'date', 'status', 'statusDate', 'faces', 'photo', 'connect', 'privacy', 'notifications'];

/** Set once the first onboarding screen was shown on this install, so `onboarding_started` is counted once. */
const STARTED_KEY = 'analytics:onboarding-started:v1';

/** The engagement or wedding day is asked only of a couple that is engaged or married. */
const stepsFor = (status: RelationshipStatus): readonly Step[] => STEPS.filter((step) => step !== 'statusDate' || status !== 'together');

/** Takes no props: the route renders it as the whole screen. */
export type OnboardingFlowProps = Record<string, never>;

/**
 * Onboarding as one screen that moves through its steps (no login, ever). Every answer is written as soon as its step
 * is left, so a closed app resumes with the fields filled in. Android's back goes to the previous step.
 */
export function OnboardingFlow() {
  const dispatch = useAppDispatch();
  const couple = useCouple();
  const myId = useMyMemberId();
  const me = useDbQuery(['onboarding', 'me', myId], (db) => liveRow('people', myId, db));
  const partnerId = couple.status === 'linked' ? (couple.partner?.memberId ?? null) : null;
  const partnerRow = useDbQuery(['onboarding', 'partner-row', partnerId], (db) => (partnerId ? liveRow('people', partnerId, db) : Promise.resolve(null)));
  const profile = useDbQuery(['onboarding', 'couple-profile'], (db) => liveRow('couple_profile', COUPLE_PROFILE_ID, db));

  const [index, setIndex] = useState(0);
  const [name, setName] = useState<string | null>(null);
  const [partner, setPartner] = useState<string>(() => partnerNameHint() ?? '');
  const [startDate, setStartDate] = useState<string | null | undefined>(undefined);
  const [nameError, setNameError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notifyDenied, setNotifyDenied] = useState(false);
  const [partnerPhoto, setPartnerPhoto] = useState<string | null>(() => partnerPhotoHint());
  // The dates asked after the name: each starts from what is already saved (a resumed onboarding), until it is changed.
  const dates = useDbQuery(['onboarding', 'dates'], (db) => liveRows('milestones', { where: 'id IN (?, ?, ?)', params: [MILESTONE_IDS.partnerBirthday, MILESTONE_IDS.engagement, MILESTONE_IDS.wedding] }, db));
  const [birthday, setBirthday] = useState<string | null | undefined>(undefined);
  const [partnerBirthday, setPartnerBirthday] = useState<string | null | undefined>(undefined);
  const [status, setStatus] = useState<RelationshipStatus | undefined>(undefined);
  const [engagementDate, setEngagementDate] = useState<string | null | undefined>(undefined);
  const [weddingDate, setWeddingDate] = useState<string | null | undefined>(undefined);
  const savedDate = (id: string) => dates.data?.find((row) => row.id === id)?.date ?? null;

  const shownName = name ?? me.data?.display_name ?? '';
  const shownDate = startDate === undefined ? (profile.data?.start_date ?? null) : startDate;
  const cover = profile.data?.cover_photo ?? null;
  const myPhoto = me.data?.photo ?? null;
  // Connected: the partner's own photo (theirs, fetched on first show) replaces anything typed here.
  const partnerSynced = useLocalMedia('people', partnerRow.data?.id ?? null, 'photo', `${partnerRow.data?.photo ?? ''}|${partnerRow.data?.photo_remote_path ?? ''}`);
  const linked = couple.status === 'linked';
  const partnerName = linked ? (couple.partner?.name || partner || null) : cleanName(partner);
  const shownBirthday = birthday === undefined ? (me.data?.birthday ?? null) : birthday;
  const shownPartnerBirthday = partnerBirthday === undefined ? savedDate(MILESTONE_IDS.partnerBirthday) : partnerBirthday;
  const shownStatus = status ?? statusFrom({ engagement: !!savedDate(MILESTONE_IDS.engagement), wedding: !!savedDate(MILESTONE_IDS.wedding) });
  const shownEngagement = engagementDate === undefined ? savedDate(MILESTONE_IDS.engagement) : engagementDate;
  const shownWedding = weddingDate === undefined ? savedDate(MILESTONE_IDS.wedding) : weddingDate;
  // The engagement or wedding day is only asked of a couple that is engaged or married, so the steps follow the answer.
  const steps = stepsFor(shownStatus);
  // Once the phones are connected (owner's call, 2026-11-23: ask to connect first), what the partner's own phone brings is
  // not asked again: their name, photo and birthday, the Connect step, and the couple's shared answers that have arrived.
  const skipped = (candidate: Step) =>
    linked &&
    (candidate === 'together' ||
      candidate === 'partner' ||
      candidate === 'partnerBirthday' ||
      candidate === 'connect' ||
      (candidate === 'date' && !!shownDate) ||
      ((candidate === 'status' || candidate === 'statusDate') && (!!savedDate(MILESTONE_IDS.engagement) || !!savedDate(MILESTONE_IDS.wedding))));
  const hop = (from: number, direction: 1 | -1) => {
    let at = from;
    while (at > 0 && at < steps.length - 1 && skipped(steps[at])) at += direction;
    return at;
  };
  // `index` may rest on a step that has just become unnecessary (the phones connected meanwhile): the next one shows.
  const shownIndex = hop(index, 1);
  const step = steps[shownIndex];

  // The step slides: swiped by the finger like a page, and arriving from the side it was reached from after a button.
  // The viewport, not the window: it follows a fold, Split View or Stage Manager resize, so the swipe width stays right.
  const { width } = useViewport();
  // On a wide screen (iPad, the open iPhone Duo) a step sits in the middle of the room between the top bar and the
  // buttons instead of hugging the top over a tall empty page (owner, 2026-11-24). Phones are unchanged.
  const wide = useTwoUp();
  const reduceMotion = useReducedMotion();
  const offset = useSharedValue(0);
  const canBack = useSharedValue(false);
  const canForward = useSharedValue(true);
  const arrivingFrom = useRef(0);
  const moves = useRef(0);

  const go = (delta: number) => {
    setProblem(null);
    moves.current += 1;
    arrivingFrom.current = delta;
    setIndex(hop(Math.min(steps.length - 1, Math.max(0, shownIndex + delta)), delta < 0 ? -1 : 1));
  };

  // Once the new step has rendered, it starts a page-width away on the side it comes from and slides to rest.
  useLayoutEffect(() => {
    const from = arrivingFrom.current;
    arrivingFrom.current = 0;
    if (from === 0) return;
    if (reduceMotion) {
      offset.set(0);
      return;
    }
    offset.set(from * width);
    offset.set(withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) }));
  }, [step, width, reduceMotion, offset]);

  // The top of the onboarding funnel, once per install (a replay or a remount doesn't count again).
  useEffect(() => {
    if (kvGet(STARTED_KEY)) return;
    kvSet(STARTED_KEY, '1');
    track('onboarding_started');
  }, []);

  useEffect(() => {
    canBack.set(shownIndex > 0 && step !== 'done' && !busy);
    canForward.set(step !== 'done' && !busy);
  }, [shownIndex, step, busy, canBack, canForward]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (shownIndex === 0 || step === 'done') return false;
      go(-1);
      return true;
    });
    return () => subscription.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `go` is rebuilt every render and reads the same values.
  }, [shownIndex, step]);

  /** Runs a step's save; moves on only once it worked. */
  const save = async (write: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await write();
      go(1);
    } catch {
      setProblem(S.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  const submitName = () => {
    if (!cleanName(shownName)) {
      setNameError(S.name.error);
      return;
    }
    setNameError(null);
    void save(() => saveMyName(shownName));
  };

  const pickCover = async (source: 'library' | 'camera') => {
    setProblem(null);
    try {
      const picked = await pickMedia(source);
      if (!picked?.[0]) return;
      const { stored } = await keepPhoto(picked[0].uri, 'couple');
      const previous = cover;
      await saveCoverPhoto(stored);
      if (previous && previous !== stored) discardMedia(previous);
    } catch {
      setProblem(S.photo.failed);
    }
  };

  /** The photo of me (written to my profile at once) or of my partner (kept as a hint until they connect). */
  const pickFace = async (who: 'me' | 'partner') => {
    setProblem(null);
    try {
      const picked = await pickMedia('library');
      if (!picked?.[0]) return;
      const { stored } = await keepPhoto(picked[0].uri, 'people');
      const previous = who === 'me' ? myPhoto : partnerPhoto;
      if (who === 'me') await saveMyPhoto(stored);
      else {
        setPartnerPhotoHint(stored);
        setPartnerPhoto(stored);
      }
      if (previous && previous !== stored) discardMedia(previous);
    } catch {
      setProblem(S.photo.failed);
    }
  };

  const removeFace = async (who: 'me' | 'partner') => {
    const previous = who === 'me' ? myPhoto : partnerPhoto;
    if (who === 'me') await saveMyPhoto(null);
    else {
      setPartnerPhotoHint(null);
      setPartnerPhoto(null);
    }
    discardMedia(previous);
  };

  /** Asks the phone's permission; when it's given the daily question's reminder is switched on at its default time. */
  const enableNotifications = async () => {
    setBusy(true);
    setProblem(null);
    let granted = false;
    try {
      granted = await notificationsAllowed(true);
    } catch {
      granted = false;
    }
    setBusy(false);
    track('onboarding_reminders', { choice: granted ? 'allowed' : 'denied' });
    if (granted) {
      dispatch(questionReminderChanged('20:00'));
      go(1);
    } else {
      // Said once, with the way on: nothing is lost, Settings has the switch.
      setNotifyDenied(true);
    }
  };

  const finish = () => {
    successFeedback();
    track('onboarding_completed', { linked });
    dispatch(onboardedChanged(true));
    router.replace('/');
  };

  const openLink = (mode: 'code' | 'scan') => router.push(`/link?mode=${mode}&from=onboarding` as Href);

  const formSteps = steps.filter((candidate) => FORM_STEPS.includes(candidate) && !skipped(candidate));
  const formIndex = formSteps.indexOf(step);
  const welcome = step.startsWith('welcome');

  /** What the primary button does on this step; a swipe to the left does the same, so a step never moves on unsaved. */
  const advance = () => {
    switch (step) {
      case 'welcome0':
      case 'welcome1':
      case 'welcome2':
      case 'together':
      case 'faces':
      case 'photo':
      case 'connect':
      case 'privacy':
      case 'notifications':
        return go(1);
      case 'name':
        return submitName();
      case 'birthday':
        return void save(() => saveMyBirthday(shownBirthday));
      case 'partnerBirthday':
        return void save(() => savePartnerBirthday(partnerName, shownPartnerBirthday));
      case 'status':
        return void save(() => saveRelationshipStatus(shownStatus));
      case 'statusDate': {
        const married = shownStatus === 'married';
        return void save(() => saveMilestoneDate(married ? 'wedding' : 'engagement', married ? shownWedding : shownEngagement));
      }
      case 'partner':
        setPartnerNameHint(partner);
        return go(1);
      case 'date':
        return void save(() => (shownDate ? saveStoryStart(shownDate) : Promise.resolve()));
      case 'done':
        return finish();
    }
  };

  const footer = (() => {
    switch (step) {
      case 'welcome0':
      case 'welcome1':
      case 'welcome2':
        return (
          <View style={styles.footer}>
            <PageDots count={3} index={shownIndex} />
            <Button title={step === 'welcome2' ? S.begin : S.next} onPress={advance} />
            {/* A new phone for someone who already uses EverUs: the partner's Reconnect code brings the story back. */}
            <Button title={S.newPhone} variant="ghost" onPress={() => router.push('/link?mode=scan&from=onboarding&newphone=1' as Href)} />
          </View>
        );
      case 'name':
        return <Button title={S.continue} loading={busy} onPress={advance} />;
      case 'birthday':
        return <Button title={shownBirthday ? S.continue : S.skip} variant={shownBirthday ? 'primary' : 'secondary'} loading={busy} onPress={advance} />;
      case 'partnerBirthday':
        return <Button title={shownPartnerBirthday ? S.continue : S.skip} variant={shownPartnerBirthday ? 'primary' : 'secondary'} loading={busy} onPress={advance} />;
      case 'status':
        return <Button title={S.continue} loading={busy} onPress={advance} />;
      case 'statusDate': {
        const day = shownStatus === 'married' ? shownWedding : shownEngagement;
        return <Button title={day ? S.continue : S.skip} variant={day ? 'primary' : 'secondary'} loading={busy} onPress={advance} />;
      }
      case 'partner':
        return <Button title={cleanName(partner) ? S.continue : S.skip} variant={cleanName(partner) ? 'primary' : 'secondary'} onPress={advance} />;
      case 'date':
        return <Button title={shownDate ? S.continue : S.skip} variant={shownDate ? 'primary' : 'secondary'} loading={busy} onPress={advance} />;
      case 'together':
        return <Button title={S.together.manual} variant="secondary" onPress={advance} />;
      case 'faces':
        return <Button title={myPhoto || partnerPhoto ? S.continue : S.skip} variant={myPhoto || partnerPhoto ? 'primary' : 'secondary'} onPress={advance} />;
      case 'photo':
        return <Button title={cover ? S.continue : S.skip} variant={cover ? 'primary' : 'secondary'} onPress={advance} />;
      case 'connect':
        return <Button title={linked ? S.continue : S.later} variant={linked ? 'primary' : 'secondary'} onPress={advance} />;
      case 'privacy':
        return <Button title={S.continue} onPress={advance} />;
      case 'notifications':
        if (notifyDenied) return <Button title={S.continue} onPress={advance} />;
        return (
          <View style={styles.footer}>
            <Button title={S.notifications.enable} icon="bell" loading={busy} onPress={() => void enableNotifications()} />
            <Button
              title={S.notifications.later}
              variant="ghost"
              disabled={busy}
              onPress={() => {
                track('onboarding_reminders', { choice: 'not_now' });
                advance();
              }}
            />
          </View>
        );
      case 'done':
        return <Button title={S.done.start} onPress={advance} />;
    }
  })();

  // Swipe left for the next step and right for the previous one: the step follows the finger like a page of a pager,
  // then slides off and the next arrives from the other side (see the layout effect above). Vertical drags stay with
  // the scroll view, an edge pulls back with resistance, and the last step is only left by its button. A swipe left does
  // what the primary button does, so a step never moves on unsaved; if that refuses (a missing name) the page springs back.
  const swipeNext = () => {
    const before = moves.current;
    advance();
    setTimeout(() => {
      if (moves.current === before) offset.set(withSpring(0));
    }, 600);
  };
  const swipeBack = () => go(-1);
  const swipe = usePanGesture({
    activeOffsetX: [-16, 16],
    failOffsetY: [-16, 16],
    onUpdate: ({ translationX }) => {
      'worklet';
      const allowed = translationX < 0 ? canForward.get() : canBack.get();
      offset.set(allowed ? translationX : translationX * 0.25);
    },
    onDeactivate: ({ translationX, velocityX }) => {
      'worklet';
      const next = (translationX < -width * 0.25 || velocityX < -600) && canForward.get();
      const back = (translationX > width * 0.25 || velocityX > 600) && canBack.get();
      if (next) offset.set(withTiming(-width, { duration: 140 }, (finished) => finished && scheduleOnRN(swipeNext)));
      else if (back) offset.set(withTiming(width, { duration: 140 }, (finished) => finished && scheduleOnRN(swipeBack)));
      else offset.set(withSpring(0, { damping: 20, stiffness: 220 }));
    },
  });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }));

  return (
    <GestureDetector gesture={swipe}>
    {/* Each step fits the screen, so it doesn't rubber-band or drag the keyboard away (owner: "should not be scrollable"); a step taller than the screen, at a large text size, still scrolls. */}
    <Screen variant="tab" wallpaper={false} footer={footer} contentStyle={styles.content} bounces={false} alwaysBounceVertical={false} overScrollMode="never" showsVerticalScrollIndicator={false} keyboardDismissMode="none">
      <View style={styles.topBar}>
        {shownIndex > 0 && step !== 'done' ? <GlassIconButton icon="chevron-left" iconSize={22} accessibilityLabel={S.back} onPress={() => go(-1)} /> : <View style={styles.topSpacer} />}
        {formIndex >= 0 && (
          <View style={styles.progress}>
            <ProgressBar fraction={(formIndex + 1) / formSteps.length} accessibilityLabel={S.step(formIndex + 1, formSteps.length)} />
          </View>
        )}
        {welcome && step !== 'welcome2' ? <Button
            title={S.skip}
            variant="ghost"
            onPress={() => {
              track('welcome_skipped', { slide: STEPS.indexOf(step) + 1 });
              setIndex(STEPS.indexOf('name'));
            }}
          /> : <View style={styles.topSpacer} />}
      </View>

      <Animated.View key={step} style={[styles.step, wide && styles.stepCentered, slide]}>
        {step === 'welcome0' && <WelcomePage index={0} />}
        {step === 'welcome1' && <WelcomePage index={1} />}
        {step === 'welcome2' && <WelcomePage index={2} />}

        {step === 'name' && (
          <>
            <StepHeading title={S.name.title} body={S.name.body} />
            <TextField
              label={S.name.field}
              placeholder={S.name.placeholder}
              value={shownName}
              onChangeText={(value) => {
                setName(value);
                if (nameError) setNameError(null);
              }}
              error={nameError}
              autoFocus
              autoCapitalize="words"
              autoComplete="given-name"
              textContentType="givenName"
              returnKeyType="next"
              maxLength={60}
              onSubmitEditing={submitName}
            />
          </>
        )}

        {step === 'birthday' && (
          <>
            <StepHeading title={S.birthday.title} body={S.birthday.body} />
            <DateField label={S.birthday.field} placeholder={S.birthday.placeholder} value={shownBirthday} onChange={setBirthday} maximumDate={todayISO()} initialDate="1995-06-15" />
          </>
        )}

        {step === 'together' && (
          <>
            <View style={styles.notifyHead}>
              <Evy pose="hero" size={170} />
            </View>
            <StepHeading title={S.together.title} body={S.together.body} />
            <View style={styles.choices}>
              <ChoiceCard icon="qr-code" title={S.connect.showCode} subtitle={S.connect.showCodeSub} onPress={() => openLink('code')} />
              <ChoiceCard icon="scan-line" title={S.connect.scan} subtitle={S.connect.scanSub} onPress={() => openLink('scan')} />
            </View>
            <ThemedText type="secondary" themeColor="textSecondary" style={[styles.centerText, styles.laterNote]}>
              {S.together.note}
            </ThemedText>
          </>
        )}

        {step === 'partner' && (
          <>
            <StepHeading title={S.partner.title} body={S.partner.body} />
            <TextField
              label={S.partner.field}
              placeholder={S.partner.placeholder}
              value={partner}
              onChangeText={setPartner}
              autoFocus
              autoCapitalize="words"
              returnKeyType="next"
              maxLength={60}
              onSubmitEditing={() => {
                setPartnerNameHint(partner);
                go(1);
              }}
            />
          </>
        )}

        {step === 'partnerBirthday' && (
          <>
            <StepHeading title={S.partnerBirthday.title(partnerName)} body={S.partnerBirthday.body} />
            <DateField label={S.partnerBirthday.field(partnerName)} placeholder={S.partnerBirthday.placeholder} value={shownPartnerBirthday} onChange={setPartnerBirthday} maximumDate={todayISO()} initialDate="1995-06-15" />
          </>
        )}

        {step === 'date' && (
          <>
            <StepHeading title={S.date.title} body={S.date.body} />
            <DateField label={S.date.field} placeholder={S.date.placeholder} value={shownDate} onChange={setStartDate} maximumDate={todayISO()} />
          </>
        )}

        {step === 'status' && (
          <>
            <StepHeading title={S.status.title} body={S.status.body} />
            <OptionList
              value={shownStatus}
              onChange={setStatus}
              options={[
                { value: 'together', icon: 'heart', ...S.status.options.together },
                { value: 'engaged', icon: 'gem', ...S.status.options.engaged },
                { value: 'married', icon: 'party-popper', ...S.status.options.married },
              ]}
            />
          </>
        )}

        {step === 'statusDate' &&
          (shownStatus === 'married' ? (
            <>
              <StepHeading title={S.wedding.title} body={S.wedding.body} />
              <DateField label={S.wedding.field} placeholder={S.wedding.placeholder} value={shownWedding} onChange={setWeddingDate} maximumDate={todayISO()} />
            </>
          ) : (
            <>
              <StepHeading title={S.engagement.title} body={S.engagement.body} />
              <DateField label={S.engagement.field} placeholder={S.engagement.placeholder} value={shownEngagement} onChange={setEngagementDate} maximumDate={todayISO()} />
            </>
          ))}

        {step === 'faces' && (
          <>
            <StepHeading title={S.faces.title} body={S.faces.body} />
            <View style={styles.faces}>
              <FacePicker name={cleanName(shownName) ?? S.faces.me} label={S.faces.meLabel} stored={myPhoto} onChoose={() => void pickFace('me')} onRemove={() => void removeFace('me')} />
              {linked ? (
                <View style={styles.partnerOwn}>
                  <ProfileAvatar name={partnerName ?? '?'} uri={partnerSynced} size={128} accessibilityLabel="" />
                  <ThemedText type="label">{partnerName ?? S.faces.partner}</ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary" style={styles.centerText}>
                    {S.faces.partnerOwn}
                  </ThemedText>
                </View>
              ) : (
                <FacePicker name={partnerName ?? S.faces.partner} initialsFrom={partnerName ?? '?'} label={S.faces.partnerLabel} stored={partnerPhoto} onChoose={() => void pickFace('partner')} onRemove={() => void removeFace('partner')} />
              )}
            </View>
          </>
        )}

        {step === 'photo' && (
          <>
            <StepHeading title={S.photo.title} body={S.photo.body} />
            <CoverPicker stored={cover} onPress={() => void pickCover('library')} />
            <View style={styles.row}>
              <Button title={cover ? S.photo.change : S.photo.choose} icon="images" variant="secondary" style={styles.flex} onPress={() => void pickCover('library')} />
              <Button title={S.photo.camera} icon="camera" variant="secondary" style={styles.flex} onPress={() => void pickCover('camera')} />
            </View>
          </>
        )}

        {step === 'connect' &&
          (linked ? (
            <View style={styles.connected}>
              <Evy pose="hero" size={190} />
              <ThemedText type="title" style={styles.centerText} accessibilityRole="header">
                {S.connect.connected(couple.partner?.name || partnerName || '')}
              </ThemedText>
              <ThemedText type="body" themeColor="textSecondary" style={styles.centerText}>
                {S.connect.connectedBody}
              </ThemedText>
            </View>
          ) : (
            <>
              <StepHeading title={S.connect.title(partnerName)} body={S.connect.body} />
              <View style={styles.avatars} accessible={false} importantForAccessibility="no-hide-descendants">
                <ProfileAvatar name={shownName || '?'} uri={mediaUri(myPhoto)} size={64} ring />
                <ProfileAvatar name={partnerName ?? '?'} uri={mediaUri(partnerPhoto)} size={64} ring style={styles.avatarOverlap} />
              </View>
              <View style={styles.choices}>
                <ChoiceCard icon="qr-code" title={S.connect.showCode} subtitle={S.connect.showCodeSub} onPress={() => openLink('code')} />
                <ChoiceCard icon="scan-line" title={S.connect.scan} subtitle={S.connect.scanSub} onPress={() => openLink('scan')} />
              </View>
              <ThemedText type="secondary" themeColor="textSecondary" style={[styles.centerText, styles.laterNote]}>
                {S.connect.laterSub}
              </ThemedText>
              <Card tone="backgroundSecondary" style={styles.secure}>
                <Icon name="lock" size={20} color="primary" />
                <View style={styles.secureText}>
                  <ThemedText type="label">{S.connect.secureTitle}</ThemedText>
                  <ThemedText type="secondary" themeColor="textSecondary">
                    {S.connect.secureBody}
                  </ThemedText>
                </View>
              </Card>
            </>
          ))}

        {step === 'privacy' && (
          <>
            <StepHeading title={S.privacy.title} />
            <View style={styles.choices}>
              <PrivacyList title={S.privacy.sharedTitle} items={S.privacy.shared} tone="shared" />
              <PrivacyList title={S.privacy.privateTitle} items={S.privacy.private} tone="private" />
              <Card tone="backgroundSecondary" style={styles.secureFlat}>
                <Icon name="lock" size={20} color="primary" />
                <View style={styles.secureText}>
                  <ThemedText type="label">{S.privacy.secureTitle}</ThemedText>
                  <ThemedText type="secondary" themeColor="textSecondary">
                    {S.privacy.secureBody}
                  </ThemedText>
                </View>
              </Card>
            </View>
          </>
        )}

        {step === 'notifications' && (
          <>
            <View style={styles.notifyHead}>
              <Evy pose="reminders" size={150} />
            </View>
            <StepHeading title={S.notifications.title} body={S.notifications.body} />
            <PrivacyList title={S.notifications.listTitle} items={S.notifications.items} tone="shared" />
            {notifyDenied && <Notice tone="info" message={S.notifications.declined} style={styles.notice} />}
          </>
        )}

        {step === 'done' && (
          <View style={styles.connected}>
            <Evy pose="standing" size={260} />
            <ThemedText type="display" style={styles.centerText} accessibilityRole="header">
              {S.done.title(cleanName(shownName) ?? '')}
            </ThemedText>
            <ThemedText type="body" themeColor="textSecondary" style={styles.centerText}>
              {S.done.body}
            </ThemedText>
          </View>
        )}

        {problem && <Notice tone="danger" message={problem} style={styles.notice} />}
      </Animated.View>
    </Screen>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    // Back on the left, Skip on the right (the welcome pages have no progress bar between them).
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: MinTouchSize,
    marginBottom: Spacing.one,
  },
  topSpacer: {
    width: MinTouchSize,
  },
  progress: {
    flex: 1,
  },
  step: {
    flexGrow: 1,
  },
  stepCentered: {
    justifyContent: 'center',
    paddingBottom: Spacing.six,
  },
  footer: {
    gap: Spacing.two,
  },
  partnerOwn: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  notifyHead: {
    alignItems: 'center',
    marginBottom: Spacing.two,
  },
  faces: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginTop: Spacing.four,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  connected: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  centerText: {
    textAlign: 'center',
  },
  secure: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    marginTop: Spacing.three,
  },
  secureFlat: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  secureText: {
    flex: 1,
    gap: Spacing.half,
  },
  laterNote: {
    marginTop: Spacing.three,
  },
  avatars: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: Spacing.four,
  },
  avatarOverlap: {
    marginLeft: -Spacing.three,
  },
  choices: {
    gap: Spacing.three,
  },
  notice: {
    marginTop: Spacing.three,
  },
});
