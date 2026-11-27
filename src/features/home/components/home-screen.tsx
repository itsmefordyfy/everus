import { router, useIsFocused, useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Evy } from '@/components/evy';
import { SplitColumns } from '@/components/split-columns';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Notice } from '@/components/ui/notice';
import { useScreenPadding } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { ThemeWallpaper } from '@/components/ui/theme-wallpaper';
import { ErrorState } from '@/components/ui/state-view';
import { MaxContentWidth, Spacing, WideContentMaxWidth } from '@/constants/theme';
import { questionFor } from '@/features/connect';
import { useAnsweredByPartner, useCouple, useMyMemberId } from '@/features/couple';
import { useActivity } from '@/features/activity';
import { DistanceSection } from '@/features/distance';
import { partnerNameHint, partnerPhotoHint } from '@/features/onboarding';
import { coupleNames, splitPeople, upcomingEvents, type UpcomingEvent } from '@/features/milestones';
import { useRequirePlus } from '@/features/subscription';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTwoUp } from '@/hooks/use-two-up';
import { useViewportSettling } from '@/hooks/use-viewport-settling';
import { daysBetween, nextAnniversary } from '@/lib/dates';
import { mediaUri } from '@/lib/media';

import { chooseCoverPhoto, removeCoverPhoto, saveStartDate, useHomeData } from '../hooks/use-home';
import { daySeed, evySays, type SaysAction } from '../lib/evy-says';
import { dailyGate, isFirstRun, partnerNudge, pickFeaturedMemory, questionStatus, upcomingPlans, type Nudge } from '../lib/summary';
import { homeRoutes } from '../routes';
import { HOME_STRINGS } from '../strings';
import { AnniversaryCard } from './anniversary-card';
import { COVER_HEIGHT, CoupleHeader, type CouplePerson } from './couple-header';
import { DailyQuestionCard } from './daily-question-card';
import { EvySaysCard } from './evy-says-card';
import { FeaturedMemoryCard } from './featured-memory-card';
import { FirstRunCard } from './first-run-card';
import { HomeSkeleton } from './home-skeleton';
import { InviteCard } from './invite-card';
import { PartnerNudgeCard } from './partner-nudge-card';
import { QuickActions } from './quick-actions';
import { RecentMemories } from './recent-memories';
import { RelationshipCounter } from './relationship-counter';
import { UpcomingPlans } from './upcoming-plans';

const go = (href: Parameters<typeof router.push>[0]) => router.push(href);

/** How many upcoming milestones and birthdays the anniversary card lists. */
const EVENT_COUNT = 4;

/**
 * Home, the showpiece: the couple's photo, how long they've been together (ticking), the next anniversary, today's
 * question, a featured memory, what's planned and the newest memories, with quick ways in. Photography, typography and
 * whitespace; one Evy at most (the anniversary celebration, or the first-run invitation, or the error).
 */
export function HomeScreen() {
  const theme = useTheme();
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const padding = useScreenPadding('tab');
  const focused = useIsFocused();
  const me = useMyMemberId();
  const couple = useCouple();
  const { query, now, today } = useHomeData();
  // New things from the partner since the notifications center was last opened (the bell's count).
  const { unread } = useActivity();
  // The partner answered today's question (the server says so without showing their answer).
  const answeredByPartner = useAnsweredByPartner();
  const gate = useRequirePlus();
  // An iPad or the open iPhone Duo: two columns under the cover. Folding or opening the Duo shows the skeleton for a moment.
  const twoUp = useTwoUp();
  const settling = useViewportSettling();
  const [coverSheet, setCoverSheet] = useState(false);
  const [moreSheet, setMoreSheet] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [pastCover, setPastCover] = useState(false);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });
  const coverEnd = COVER_HEIGHT + insets.top;
  // Once the cover has scrolled away, the status bar sits on the page again: it takes the page's ink and a band of the
  // page's color, so the clock never floats over the content.
  useAnimatedReaction(
    () => scrollY.get() > coverEnd - insets.top,
    (past, previous) => {
      if (past !== previous) scheduleOnRN(setPastCover, past);
    },
  );
  const band = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.get(), [coverEnd - insets.top - Spacing.five, coverEnd - insets.top], [0, 1], 'clamp') }));

  // iOS lets each screen choose its status bar (UIViewControllerBasedStatusBarAppearance), so RN's StatusBar is
  // ignored there: light over the cover photo while Home is in front, the theme's own (which follows a manual Dark
  // choice, not just the phone's) once it scrolls away or another tab is shown (seen on the simulator, 2026-11-22).
  const navigation = useNavigation();
  const profileRow = query.data?.profile;
  const hasCover = !!(profileRow?.cover_photo || profileRow?.cover_photo_remote_path);
  const lightBar = hasCover && !pastCover ? true : scheme === 'dark';
  const themeBar = scheme === 'dark' ? 'light' : 'dark';
  useEffect(() => {
    navigation.getParent()?.setOptions({ statusBarStyle: focused ? (lightBar ? 'light' : 'dark') : themeBar });
  }, [navigation, focused, lightBar, themeBar]);

  if (query.isPending || settling) return <HomeSkeleton />;
  if (query.isError) return <ErrorState message={HOME_STRINGS.error} onRetry={() => void query.refetch()} illustration={<Evy pose="sorry" size={120} />} />;

  const data = query.data;
  const linked = couple.status === 'linked';
  const people = splitPeople(data.people, me, couple.partner?.memberId);
  const myName = people.me?.display_name ?? HOME_STRINGS.you;
  // Before the partner connects, the name and photo typed in onboarding stand in for them (kept on this phone only).
  const hintName = linked ? null : partnerNameHint();
  const hintPhoto = linked ? null : mediaUri(partnerPhotoHint());
  const partnerName = people.partner?.display_name ?? couple.partner?.name ?? hintName;
  const mePerson: CouplePerson = { id: people.me?.id ?? me, name: myName, photo: people.me?.photo ?? null, photoRemote: people.me?.photo_remote_path ?? null };
  const partnerPerson: CouplePerson | null = people.partner
    ? { id: people.partner.id, name: people.partner.display_name, photo: people.partner.photo, photoRemote: people.partner.photo_remote_path }
    : hintName || hintPhoto
      ? { id: 'partner-hint', name: hintName ?? '?', photo: null, uri: hintPhoto }
      : null;
  const names = coupleNames(myName, partnerName);

  const profile = data.profile;
  const startDate = profile?.start_date ?? null;
  const celebrating = !!startDate && nextAnniversary(startDate, now).inDays === 0;
  const events = upcomingEvents({ milestones: data.milestones, people: data.people }, now, EVENT_COUNT);
  const featured = pickFeaturedMemory(data.featuredCandidates);
  const plans = upcomingPlans(data.plannedPlans, now);
  const status = questionStatus(data.answers, me, linked && answeredByPartner.includes(dailyGate(now)));
  const question = questionFor(today).text;
  const nudge = partnerNudge({ partnerId: linked ? (couple.partner?.memberId ?? null) : null, question: status, memories: data.justAdded, plans: data.justAddedPlans, now });
  const firstRun = isFirstRun(data);

  // Evy's line for today: rules over what's already on the phone (never over the first-run or anniversary-day Evy).
  const nearestEvent = events[0];
  const says = evySays({
    now,
    name: myName,
    partnerName,
    anniversary: startDate ? { inDays: nextAnniversary(startDate, now).inDays, years: nextAnniversary(startDate, now).years } : null,
    soonEvent: nearestEvent ? { title: nearestEvent.title, inDays: nearestEvent.inDays } : null,
    visitInDays: profile?.apart === 1 && profile.next_visit ? daysBetween(today, profile.next_visit) : null,
    questionAnswered: status.mine,
    hasPlannedDate: plans.length > 0,
    daysSinceMemory: data.recentMemories[0] ? Math.max(0, daysBetween(data.recentMemories[0].happened_on, today)) : null,
    seed: daySeed(now),
  });
  const doSays = (action: SaysAction) => {
    switch (action) {
      case 'anniversary-note':
      case 'note':
        return go(homeRoutes.newNote);
      case 'ideas':
        return go(homeRoutes.ideas);
      case 'question':
        return go(homeRoutes.question);
      case 'plan':
        return go(homeRoutes.newPlan);
      case 'memory':
        return gate.requireRoom('memories', data.memoryCount, () => go(homeRoutes.newMemory));
      case 'evy':
        return go(homeRoutes.evy);
    }
  };

  const openEvent = (event: UpcomingEvent) => go(event.source === 'milestone' ? homeRoutes.milestone(event.id) : homeRoutes.milestones);
  const editCover = () => {
    setPhotoFailed(false);
    setCoverSheet(true);
  };
  const pickCover = (source: 'library' | 'camera') => {
    chooseCoverPhoto(source, profile?.cover_photo ?? null).catch(() => setPhotoFailed(true));
  };

  const leftColumn = (
    <>
          <RelationshipCounter startDate={startDate} onSetStartDate={saveStartDate} />
          {/* Only for couples who switched on "We're apart": the countdown, both clocks and the thinking-of-you tap. */}
          <DistanceSection />
          {!firstRun && !celebrating && <EvySaysCard says={says} today={today} onAction={doSays} />}
          {nudge && partnerPerson && <PartnerNudgeCard text={nudgeText(nudge, partnerPerson.name)} partner={partnerPerson} onPress={() => go(nudgeRoute(nudge))} />}
          {!linked && <InviteCard onConnect={() => go(homeRoutes.link)} />}
          <QuickActions
            memoryLocked={!gate.hasRoom('memories', data.memoryCount)}
            onAddMemory={() => gate.requireRoom('memories', data.memoryCount, () => go(homeRoutes.newMemory))}
            onQuestion={() => go(homeRoutes.question)}
            onWriteNote={() => go(homeRoutes.newNote)}
            onAskEvy={() => go(homeRoutes.evy)}
            onMore={() => setMoreSheet(true)}
          />
          <AnniversaryCard startDate={startDate} now={now} events={events} allowEvy onOpenEvent={openEvent} onOpenMilestones={() => go(homeRoutes.milestones)} />
    </>
  );
  const rightColumn = (
    <>
          <DailyQuestionCard question={question} status={status} partnerName={linked ? partnerName : null} onPress={() => go(homeRoutes.question)} />
          {firstRun ? (
            <FirstRunCard showEvy={!celebrating} onAddMemory={() => go(homeRoutes.newMemory)} onPlan={() => go(homeRoutes.newPlan)} onQuestion={() => go(homeRoutes.question)} />
          ) : (
            <>
              {featured && (
                <Section title={HOME_STRINGS.featured.title}>
                  <FeaturedMemoryCard memory={featured} onPress={() => go(homeRoutes.memory(featured.id))} />
                </Section>
              )}
              <UpcomingPlans plans={plans} onOpen={(id) => go(homeRoutes.plan(id))} onSeeAll={() => go(homeRoutes.plans)} onPlan={() => go(homeRoutes.newPlan)} />
              <RecentMemories memories={data.recentMemories} inset={twoUp ? 0 : padding.paddingLeft} onOpen={(id) => go(homeRoutes.memory(id))} onSeeAll={() => go(homeRoutes.story)} />
            </>
          )}
    </>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Android: expo-status-bar. iOS takes the style from the (tabs) screen's option set below. */}
      {focused && process.env.EXPO_OS === 'android' && <StatusBar style={lightBar ? 'light' : 'dark'} />}
      {/* The theme's wallpaper (owner, 2026-11-24: on every tab, not Home only): its wash and picture, fixed behind the scroll so cards pass over it. */}
      <ThemeWallpaper />
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentInsetAdjustmentBehavior="never" contentContainerStyle={{ paddingBottom: padding.paddingBottom }}>
        <CoupleHeader
          cover={profile?.cover_photo ?? null}
          hasCover={hasCover}
          me={mePerson}
          partner={partnerPerson}
          names={names}
          title={profile?.couple_title ?? null}
          scrollY={scrollY}
          onEditCover={editCover}
          onOpenNotifications={() => go(homeRoutes.notifications)}
          onOpenLamp={() => go(homeRoutes.lamp)}
          unread={unread}
        />
        <View style={[styles.content, twoUp && styles.contentWide, { paddingLeft: padding.paddingLeft, paddingRight: padding.paddingRight }]}>
          {photoFailed && <Notice tone="danger" message={HOME_STRINGS.header.photoFailed} />}
          {twoUp ? <SplitColumns gap={Spacing.four} columnStyle={styles.column} left={leftColumn} right={rightColumn} /> : <>{leftColumn}{rightColumn}</>}
        </View>
      </Animated.ScrollView>
      <Animated.View pointerEvents="none" style={[styles.band, { height: insets.top, backgroundColor: theme.primarySoft }, band]} />
      <ActionSheet
        visible={moreSheet}
        title={HOME_STRINGS.more.title}
        options={[
          { label: HOME_STRINGS.more.plan, icon: 'calendar-plus', onPress: () => go(homeRoutes.newPlan) },
          { label: HOME_STRINGS.more.ideas, icon: 'lightbulb', onPress: () => go(homeRoutes.ideas) },
          { label: HOME_STRINGS.more.money, icon: 'piggy-bank', onPress: () => go(homeRoutes.money) },
          { label: HOME_STRINGS.more.openWhen, icon: 'mail-open', onPress: () => go(homeRoutes.openWhen) },
          { label: HOME_STRINGS.more.capsules, icon: 'hourglass', onPress: () => go(homeRoutes.capsules) },
          { label: HOME_STRINGS.more.milestones, icon: 'calendar-heart', onPress: () => go(homeRoutes.milestones) },
          { label: HOME_STRINGS.more.distance, icon: 'plane', onPress: () => go(homeRoutes.distance) },
        ]}
        onClose={() => setMoreSheet(false)}
      />
      <ActionSheet
        visible={coverSheet}
        title={hasCover ? HOME_STRINGS.header.changePhoto : HOME_STRINGS.header.addPhoto}
        options={[
          { label: HOME_STRINGS.header.choosePhoto, icon: 'images', onPress: () => pickCover('library') },
          { label: HOME_STRINGS.header.takePhoto, icon: 'camera', onPress: () => pickCover('camera') },
          ...(hasCover ? [{ label: HOME_STRINGS.header.removePhoto, icon: 'trash-2' as const, destructive: true, onPress: () => void removeCoverPhoto(profile?.cover_photo ?? null).catch(() => setPhotoFailed(true)) }] : []),
        ]}
        onClose={() => setCoverSheet(false)}
      />
    </View>
  );
}

function nudgeText(nudge: Nudge, name: string): string {
  switch (nudge.kind) {
    case 'question':
      return HOME_STRINGS.nudge.partnerAnsweredMineMissing(name);
    case 'memory':
      return HOME_STRINGS.nudge.newMemory(name, nudge.title);
    case 'plan':
      return HOME_STRINGS.nudge.newPlan(name, nudge.title);
  }
}

function nudgeRoute(nudge: Nudge) {
  switch (nudge.kind) {
    case 'question':
      return homeRoutes.question;
    case 'memory':
      return homeRoutes.memory(nudge.id);
    case 'plan':
      return homeRoutes.plan(nudge.id);
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    gap: Spacing.five,
    paddingTop: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  contentWide: {
    maxWidth: WideContentMaxWidth,
  },
  column: {
    gap: Spacing.five,
  },
  band: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
