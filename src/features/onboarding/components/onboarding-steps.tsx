import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Evy, LogoMark, type EvyPose } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { ripple, showsPressed } from '@/components/ui/press';
import { Radius, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useViewport } from '@/hooks/use-viewport';
import { tapFeedback } from '@/lib/haptics';
import { mediaUri } from '@/lib/media';

import { ONBOARDING_STRINGS as S } from '../strings';

const FACE_SIZE = 128;
const WELCOME_POSES: readonly EvyPose[] = ['hero', 'memories', 'question'];

export type WelcomePageProps = { index: 0 | 1 | 2 };

/** A soft bloom of the brand's rose behind Evy, so she sits in light rather than on a flat page. */
function Halo({ size, stageWidth, stageHeight }: { size: number; stageWidth: number; stageHeight: number }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const color = dark ? theme.dustyPink : theme.softRose;
  const opacity = dark ? 0.32 : 0.85;
  return (
    <View pointerEvents="none" style={[styles.halo, { width: size, height: size, left: (stageWidth - size) / 2, top: (stageHeight - size) / 2 }]} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="0.62" stopColor={color} stopOpacity={opacity * 0.4} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#halo)" />
      </Svg>
    </View>
  );
}

/**
 * One of the three editorial welcome pages: the first shows the EverUs mark on its own (no icon tile around it), the
 * others Evy, each on a soft halo, then an overline, a Playfair headline and a calm line.
 */
const SHORT_SCREEN_HEIGHT = 760;

export function WelcomePage({ index }: WelcomePageProps) {
  const page = S.welcome[index];
  // A short screen (the open iPhone Duo in landscape, about 670 pt tall; a small phone) gets smaller art, so the
  // whole page fits above the buttons instead of pushing the promise line under them.
  const short = useViewport().height < SHORT_SCREEN_HEIGHT;
  const art = index === 0 ? (short ? 100 : 150) : short ? 150 : 220;
  return (
    <View style={styles.welcome}>
      <View style={[styles.stage, { width: art * 1.6, height: art * 1.1 }]}>
        <Halo size={art * 1.6} stageWidth={art * 1.6} stageHeight={art * 1.1} />
        {index === 0 ? <LogoMark size={short ? 88 : 132} accessibilityLabel="EverUs" /> : <Evy pose={WELCOME_POSES[index]} size={art} />}
      </View>
      <View style={styles.welcomeText}>
        <ThemedText type="overline" themeColor="primary" style={styles.center}>
          {page.overline.toUpperCase()}
        </ThemedText>
        <ThemedText type="display" style={styles.center} accessibilityRole="header">
          {page.title}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary" style={styles.center}>
          {page.body}
        </ThemedText>
        {index === 0 && (
          <ThemedText type="special" themeColor="primary" style={[styles.center, styles.promise]}>
            {S.promise}
          </ThemedText>
        )}
      </View>
    </View>
  );
}

export type PageDotsProps = { count: number; index: number };

/** Where the welcome is (dots), read as "Step 1 of 3". */
export function PageDots({ count, index }: PageDotsProps) {
  const theme = useTheme();
  return (
    <View style={styles.dots} accessible accessibilityLabel={S.step(index + 1, count)}>
      {Array.from({ length: count }, (_, dot) => (
        <View key={dot} style={[styles.dot, { backgroundColor: dot === index ? theme.primary : theme.softRose }, dot === index && styles.dotActive]} />
      ))}
    </View>
  );
}

export type StepHeadingProps = { title: string; body?: string };

/** A form step's title and line. */
export function StepHeading({ title, body }: StepHeadingProps) {
  return (
    <View style={styles.heading}>
      <ThemedText type="largeTitle" accessibilityRole="header">
        {title}
      </ThemedText>
      {body && (
        <ThemedText type="body" themeColor="textSecondary">
          {body}
        </ThemedText>
      )}
    </View>
  );
}

export type CoverPickerProps = { stored: string | null; onPress: () => void };

/** The cover photo's frame: the photo when one is chosen, else a soft invitation to add one. */
export function CoverPicker({ stored, onPress }: CoverPickerProps) {
  const theme = useTheme();
  const uri = mediaUri(stored);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={uri ? S.photo.coverLabel : S.photo.emptyLabel}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      android_ripple={ripple(theme.ripple)}
      style={({ pressed }) => [styles.cover, { backgroundColor: theme.backgroundSecondary }, showsPressed(pressed) && styles.pressed]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      ) : (
        <View style={styles.coverEmpty}>
          <IconTile icon="camera" background="backgroundElement" />
          <ThemedText type="label" themeColor="primary">
            {S.photo.emptyLabel}
          </ThemedText>
        </View>
      )}
    </Pressable>
  );
}

export type FacePickerProps = {
  /** The name under the circle and in its initials. */
  name: string;
  /** What the circle's initials come from when that isn't the label ("Your partner" shows a question mark). */
  initialsFrom?: string;
  /** What screen readers hear for the empty circle ("Add your photo"). */
  label: string;
  stored: string | null;
  onChoose: () => void;
  onRemove: () => void;
};

/** One person's round photo to tap, with a small camera badge while it's empty, and Change / Remove under it. */
export function FacePicker({ name, initialsFrom, label, stored, onChoose, onRemove }: FacePickerProps) {
  const theme = useTheme();
  const uri = mediaUri(stored);
  return (
    <View style={styles.face}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={uri ? `${name}. ${S.faces.change}` : label}
        onPress={() => {
          tapFeedback();
          onChoose();
        }}
        style={({ pressed }) => [styles.faceCircle, showsPressed(pressed) && styles.pressed]}>
        <ProfileAvatar name={initialsFrom ?? name} uri={uri} size={FACE_SIZE} accessibilityLabel="" />
        <View style={[styles.faceBadge, { backgroundColor: theme.primary, borderColor: theme.background }]}>
          <Icon name={uri ? 'pencil' : 'camera'} size={16} color="onPrimary" />
        </View>
      </Pressable>
      <ThemedText type="label">{name}</ThemedText>
      {uri ? <Button title={S.faces.remove} variant="ghost" size="small" onPress={onRemove} /> : <View style={styles.faceSpacer} />}
    </View>
  );
}

export type ChoiceCardProps = { icon: IconName; title: string; subtitle: string; onPress: () => void };

/** A large tappable choice (Show my code, Scan their code). */
export function ChoiceCard({ icon, title, subtitle, onPress }: ChoiceCardProps) {
  return (
    <Card
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      accessibilityLabel={`${title}. ${subtitle}`}
      style={styles.choice}>
      <IconTile icon={icon} />
      <View style={styles.choiceText}>
        <ThemedText type="cardTitle">{title}</ThemedText>
        <ThemedText type="secondary" themeColor="textSecondary">
          {subtitle}
        </ThemedText>
      </View>
      <Icon name="chevron-right" color="textTertiary" />
    </Card>
  );
}

export type PrivacyListProps = { title: string; items: readonly { icon: string; text: string }[]; tone: 'shared' | 'private' };

/** What's shared or what stays on this phone, as a calm card of icon rows. */
export function PrivacyList({ title, items, tone }: PrivacyListProps) {
  return (
    <View style={styles.privacy}>
      <ThemedText type="overline" themeColor="textSecondary" accessibilityRole="header">
        {title.toUpperCase()}
      </ThemedText>
      <Card style={styles.privacyCard}>
        {items.map((item) => (
          <View key={item.text} style={styles.privacyRow}>
            <IconTile icon={item.icon as IconName} color={tone === 'private' ? 'mauve' : 'primary'} background={tone === 'private' ? 'backgroundSelected' : 'primarySoft'} />
            <ThemedText type="body" style={styles.privacyText}>
              {item.text}
            </ThemedText>
          </View>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  faceCircle: {
    width: FACE_SIZE,
    height: FACE_SIZE,
  },
  faceBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceSpacer: {
    height: 36,
  },
  welcome: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
  },
  welcomeText: {
    gap: Spacing.three,
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
    // A comfortable line length on iPad; a phone is narrower than this anyway.
    maxWidth: 560,
  },
  center: {
    textAlign: 'center',
  },
  promise: {
    marginTop: Spacing.two,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
  },
  dotActive: {
    width: 22,
  },
  heading: {
    gap: Spacing.two,
    marginBottom: Spacing.four,
  },
  cover: {
    aspectRatio: 4 / 3,
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  coverEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.85,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  choiceText: {
    flex: 1,
    gap: Spacing.half,
  },
  privacy: {
    gap: Spacing.two,
  },
  privacyCard: {
    gap: Spacing.three,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  privacyText: {
    flex: 1,
  },
});
