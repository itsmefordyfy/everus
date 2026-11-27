import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { HeroInk, PhotoScrim, Spacing } from '@/constants/theme';
import { ACTIVITY_STRINGS } from '@/features/activity';
import { LampButton } from '@/features/lamp';
import { MediaImage, useLocalMedia } from '@/features/couple';
import { useTheme } from '@/hooks/use-theme';

import { HOME_STRINGS } from '../strings';

/** `uri` is a photo already on this phone (the partner's onboarding photo, before they connect); `photo` is a synced one. */
export type CouplePerson = { id: string; name: string; photo: string | null; /** The synced photo's path on the server: a new one means a new picture even if `photo` reads the same. */ photoRemote?: string | null; uri?: string | null };

export type CoupleHeaderProps = {
  /** couple_profile.cover_photo (`documents://…`), or null for none yet. */
  cover: string | null;
  /** The profile has a cover the couple chose, even if this phone hasn't downloaded it yet. */
  hasCover: boolean;
  me: CouplePerson;
  partner: CouplePerson | null;
  /** "Mia & Leo". */
  names: string;
  /** The couple's own title ("The Adventurers"), shown under the names. */
  title: string | null;
  /** How far Home has scrolled, for the cover's gentle parallax (none with Reduce Motion). */
  scrollY?: SharedValue<number>;
  onEditCover: () => void;
  /** Opens the notifications center (the button that used to open Milestones). */
  onOpenNotifications: () => void;
  /** Opens the heart lamp (the round lamp button left of the bell). */
  onOpenLamp: () => void;
  /** How many things are new there since the last look; a small count on the bell. */
  unread: number;
};

/** The cover's height under the status bar. */
export const COVER_HEIGHT = 340;
const AVATAR = 64;

/**
 * The top of Home: the couple's photo full-bleed under the status bar with a soft scrim, both faces overlapping, their
 * names in Playfair and their title. Without a photo, a blush backdrop with the EverUs mark and an invitation to add
 * one. The two controls float over it (glass on iOS 26, a dark circle elsewhere).
 */
export function CoupleHeader({ cover, hasCover, me, partner, names, title, scrollY, onEditCover, onOpenNotifications, onOpenLamp, unread }: CoupleHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const height = COVER_HEIGHT + insets.top;
  const onPhoto = hasCover;
  const ink = onPhoto ? HeroInk.text : theme.text;

  // Pulled down: the photo grows to fill the gap. Scrolled up: it moves at half speed, so it sinks away behind the page.
  const parallax = useAnimatedStyle(() => {
    if (!scrollY || reduceMotion) return {};
    const y = scrollY.get();
    return {
      transform: [{ translateY: y < 0 ? y / 2 : y * 0.4 }, { scale: y < 0 ? interpolate(y, [-height, 0], [2, 1]) : 1 }],
    };
  });

  return (
    <View style={[styles.header, { height }]}>
      {/* The clip reaches a cover's height above the header, so a pull-down can stretch the photo up into the gap, and
          ends at the header's bottom, so scrolling never lets it show under the content. */}
      <View style={[styles.clip, { top: -height }]} pointerEvents="none">
        <Animated.View style={[styles.cover, { top: height, height }, parallax]}>
          {onPhoto ? (
            <>
              <MediaImage table="couple_profile" column="cover_photo" rowId={COUPLE_PROFILE_ID} stored={cover} style={StyleSheet.absoluteFill} accessibilityLabel={HOME_STRINGS.header.coverLabel(names)} />
              <LinearGradient colors={[...PhotoScrim.colors]} locations={[...PhotoScrim.locations]} style={StyleSheet.absoluteFill} pointerEvents="none" />
            </>
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.blank, { backgroundColor: theme.primarySoft }]}>
              <LogoMark size={150} color="softRose" style={styles.mark} />
            </View>
          )}
        </Animated.View>
      </View>

      <View style={[styles.controls, { top: insets.top + Spacing.two, right: insets.right + Spacing.three }]}>
        <LampButton appearance={onPhoto ? 'dark' : 'theme'} onPress={onOpenLamp} />
        <View>
          <GlassIconButton icon="bell" appearance={onPhoto ? 'dark' : 'theme'} accessibilityLabel={unread > 0 ? ACTIVITY_STRINGS.bellUnread(unread) : ACTIVITY_STRINGS.bell} onPress={onOpenNotifications} />
          {unread > 0 && (
            // Outside the glass (which is never clipped), on its corner; decorative, the button's label carries the count.
            <View pointerEvents="none" style={[styles.badge, { backgroundColor: theme.danger }]} accessibilityElementsHidden importantForAccessibility="no">
              <ThemedText type="caption" style={styles.badgeText}>
                {unread > 9 ? '9+' : String(unread)}
              </ThemedText>
            </View>
          )}
        </View>
      </View>

      <View style={[styles.bottom, { paddingLeft: insets.left + Spacing.three, paddingRight: insets.right + Spacing.three }]}>
        <View style={styles.avatars} accessible accessibilityLabel={names}>
          <PersonAvatar person={me} />
          {partner && <PersonAvatar person={partner} style={styles.overlap} />}
        </View>
        <ThemedText type="display" style={{ color: ink }} numberOfLines={2} accessibilityRole="header">
          {names}
        </ThemedText>
        {title && (
          <ThemedText type="special" style={{ color: onPhoto ? HeroInk.muted : theme.textSecondary }} numberOfLines={2}>
            {title}
          </ThemedText>
        )}
        {!onPhoto && <Button title={HOME_STRINGS.header.addPhoto} icon="camera" variant="outline" size="small" onPress={onEditCover} style={styles.addPhoto} />}
      </View>
    </View>
  );
}

function PersonAvatar({ person, style }: { person: CouplePerson; style?: object }) {
  // A synced profile photo may still be on the partner's phone only: fetched on first show.
  const synced = useLocalMedia('people', person.uri ? null : person.id, 'photo', `${person.photo ?? ''}|${person.photoRemote ?? ''}`);
  return <ProfileAvatar name={person.name} uri={person.uri ?? synced} size={AVATAR} ring accessibilityLabel="" style={style} />;
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontWeight: 700,
    fontSize: 11,
    lineHeight: 14,
  },
  header: {
    justifyContent: 'flex-end',
  },
  clip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  cover: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  blank: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    opacity: 0.55,
    marginBottom: Spacing.six,
  },
  controls: {
    position: 'absolute',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  bottom: {
    gap: Spacing.one,
    paddingBottom: Spacing.four,
  },
  avatars: {
    flexDirection: 'row',
    marginBottom: Spacing.two,
  },
  overlap: {
    marginLeft: -Spacing.three,
  },
  addPhoto: {
    alignSelf: 'flex-start',
    marginTop: Spacing.two,
  },
});
