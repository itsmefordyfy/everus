import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { SplitColumns } from '@/components/split-columns';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SettingsGroup } from '@/components/ui/settings-group';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { HeroInk, PhotoScrim, Radius, Spacing, WideContentMaxWidth } from '@/constants/theme';
import { MediaImage, useCouple } from '@/features/couple';
import { YearRecapRow } from '@/features/recap';
import { formatDate } from '@/lib/calendar';
import { useTwoUp } from '@/hooks/use-two-up';
import { useViewportSettling } from '@/hooks/use-viewport-settling';
import { tapFeedback } from '@/lib/haptics';

import { useConnectionWatch, useCoupleProfile, usePeopleView, useSyncLine } from '../hooks/use-us';
import { US_STRINGS } from '../strings';
import { PersonAvatar } from './person-avatar';
import { PersonCard } from './person-card';

const T = US_STRINGS.tab;
const R = US_STRINGS.rows;
const G = US_STRINGS.groups;

const go = (href: string) => () => {
  tapFeedback();
  router.push(href as Href);
};

/**
 * The Us tab: the two of you at the top (photos, names, together since, how sharing is doing), then our profile, me,
 * partner and the private space. How the app behaves (appearance, notifications, subscription, privacy, your data,
 * about) is on Settings, behind the gear beside the title (owner's request, 2026-11-22).
 */
export function UsTab() {
  useConnectionWatch();
  const couple = useCouple();
  const people = usePeopleView();
  const profile = useCoupleProfile();
  const sync = useSyncLine();
  // An iPad or the open iPhone Duo: the two of you on the left, the groups on the right.
  const twoUp = useTwoUp();
  const settling = useViewportSettling();

  if (people.loading || profile.isPending || settling) return <LoadingState />;
  if (people.error || profile.isError) {
    return (
      <ErrorState
        illustration={<Evy pose="sorry" size={120} />}
        onRetry={() => {
          people.refetch();
          void profile.refetch();
        }}
      />
    );
  }

  const me = people.me;
  const myName = me?.display_name ?? T.you;
  const partnerName = people.partnerName;
  const names = partnerName ? `${myName} ${T.and} ${partnerName}` : myName;
  const coupleTitle = profile.data?.couple_title?.trim() || names;
  const start = profile.data?.start_date ?? null;
  const cover = profile.data?.cover_photo ?? null;
  const hasCover = !!(cover || profile.data?.cover_photo_remote_path);
  const linked = couple.status === 'linked';

  const avatars = (
    <View style={styles.avatars} importantForAccessibility="no-hide-descendants">
      <PersonAvatar person={me} fallbackName={myName} size={56} ring />
      <PersonAvatar person={people.partner} fallbackUri={people.partnerPhoto} fallbackName={partnerName ?? '+'} size={56} ring style={styles.overlap} />
    </View>
  );

  const partnerCaption = linked ? T.connected : T.notConnected;
  const partnerLabel = partnerName ?? T.yourPartner;
  const peopleRow = (
    <View style={styles.people}>
      <PersonCard
        role={T.mePerson}
        name={myName}
        caption={me?.nickname?.trim() || R.me}
        avatar={<PersonAvatar person={me} fallbackName={myName} size={64} accessibilityLabel="" />}
        accessibilityLabel={T.cardLabel(T.mePerson, myName, R.me)}
        onPress={go('/us/profile')}
      />
      <PersonCard
        role={T.partnerPerson}
        name={partnerLabel}
        caption={partnerCaption}
        connected={linked}
        avatar={<PersonAvatar person={people.partner} fallbackUri={people.partnerPhoto} fallbackName={partnerName ?? '+'} size={64} accessibilityLabel="" />}
        accessibilityLabel={T.cardLabel(T.partnerPerson, partnerLabel, partnerCaption)}
        onPress={go('/us/partner')}
        action={linked ? undefined : { title: US_STRINGS.partner.connect, onPress: go('/link') }}
      />
    </View>
  );
  const leftColumn = (
    <>
        <Card shape="hero" padded={false} onPress={go('/us/couple')} accessibilityLabel={`${coupleTitle}. ${start ? T.together(formatDate(start, { month: 'long' })) : T.noDate}`}>
          {hasCover ? (
            <View style={styles.cover}>
              <MediaImage table="couple_profile" column="cover_photo" rowId="profile" stored={cover} style={StyleSheet.absoluteFill} />
              <LinearGradient colors={PhotoScrim.colors} locations={PhotoScrim.locations} style={StyleSheet.absoluteFill} />
              <View style={styles.coverText}>
                <ThemedText type="title" style={styles.heroInk} numberOfLines={2}>
                  {coupleTitle}
                </ThemedText>
                <ThemedText type="date" style={styles.heroMuted}>
                  {start ? T.together(formatDate(start, { month: 'long' })) : T.noDate}
                </ThemedText>
              </View>
            </View>
          ) : (
            <View style={styles.plainHero}>
              {avatars}
              <ThemedText type="title" style={styles.center} numberOfLines={2}>
                {coupleTitle}
              </ThemedText>
              <ThemedText type="date" themeColor={start ? 'primary' : 'textSecondary'} style={styles.center}>
                {start ? T.together(formatDate(start, { month: 'long' })) : T.noDate}
              </ThemedText>
            </View>
          )}
        </Card>

        <View style={styles.sync} accessibilityLiveRegion="polite">
          <Icon name={sync.tone === 'warning' ? 'triangle-alert' : linked ? 'cloud' : 'smartphone'} size={16} color={sync.tone === 'warning' ? 'statusWarn' : 'textSecondary'} />
          <ThemedText type="caption" themeColor={sync.tone === 'warning' ? 'statusWarn' : 'textSecondary'}>
            {sync.text}
          </ThemedText>
        </View>

        {peopleRow}
    </>
  );
  const rightColumn = (
    <SettingsGroup title={G.ourSpace}>
      <ListRow icon="book-open" title={R.coupleProfile} subtitle={profile.data?.couple_title?.trim() || (start ? T.together(formatDate(start)) : R.coupleProfileEmpty)} onPress={go('/us/couple')} />
      <ListRow icon="plane" title={R.distance} subtitle={profile.data?.apart === 1 ? R.distanceOn : R.distanceOff} onPress={go('/us/distance')} />
      <YearRecapRow />
      <ListRow icon="lock" title={R.privateSpace} subtitle={R.privateSpaceSub} onPress={go('/private')} />
    </SettingsGroup>
  );

  return (
    <Screen variant="tab" contentStyle={twoUp ? styles.wide : undefined}>
      <View style={styles.page}>
        <View style={styles.header}>
          <ThemedText type="largeTitle" accessibilityRole="header">
            {T.title}
          </ThemedText>
          <GlassIconButton icon="settings" accessibilityLabel={US_STRINGS.settings.open} onPress={go('/settings')} />
        </View>

        {twoUp ? <SplitColumns gap={Spacing.four} columnStyle={styles.column} left={leftColumn} right={rightColumn} /> : <>{leftColumn}{rightColumn}</>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wide: {
    maxWidth: WideContentMaxWidth,
  },
  column: {
    gap: Spacing.four,
  },
  page: {
    gap: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cover: {
    aspectRatio: 16 / 10,
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  coverText: {
    padding: Spacing.four,
    gap: Spacing.one,
  },
  plainHero: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.four,
  },
  avatars: {
    flexDirection: 'row',
    marginBottom: Spacing.two,
  },
  overlap: {
    marginLeft: -Spacing.three,
  },
  heroInk: {
    color: HeroInk.text,
  },
  heroMuted: {
    color: HeroInk.muted,
  },
  center: {
    textAlign: 'center',
  },
  people: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  sync: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    marginTop: -Spacing.two,
  },
});
