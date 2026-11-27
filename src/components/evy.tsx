import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { LOGO_ASPECT, LOGO_PATH, LOGO_VIEWBOX } from './logo-mark-path';

/**
 * Evy, the Love Bunny: EverUs's mascot and the AI companion's persona (docs/superpowers/specs/2026-11-22-everus-design-
 * system.md, "Evy"). Her look is the official sheet the owner approved on 2026-11-23 (assets/brand/evy-official.jpg);
 * every pose is drawn from it by scripts/evy/generate-poses.mjs and cut out by scripts/evy/evy-cut.py. Where she
 * appears: onboarding (`hero`), the companion (`EvyAvatar`), empty states in the matching action pose (`question`,
 * `memories`, `date-plans`, `love-notes`, `sleepy` for "nothing yet"), celebrations (`milestone`, `in-love`), the
 * reveal (`excited`), and errors and "not found" (`sorry`). `EvyHead` is her head alone, for small places. At most one
 * Evy per screen, never on every card, never in the tab bar.
 */
export type EvyPose =
  | 'hero'
  | 'profile'
  | 'happy'
  | 'excited'
  | 'in-love'
  | 'cheerful'
  | 'surprised'
  | 'thinking'
  | 'sleepy'
  | 'sorry'
  | 'listening'
  | 'question'
  | 'milestone'
  | 'memories'
  | 'date-plans'
  | 'love-notes'
  | 'anniversary'
  | 'bucket-list'
  | 'time-capsule'
  | 'challenges'
  | 'reminders'
  | 'default'
  | 'standing'
  | 'flying';

const POSES: Record<EvyPose, { source: ImageSource; aspect: number }> = {
  hero: { source: require('@/assets/images/evy/hero.webp'), aspect: 363 / 640 },
  profile: { source: require('@/assets/images/evy/profile.webp'), aspect: 430 / 640 },
  happy: { source: require('@/assets/images/evy/happy.webp'), aspect: 367 / 640 },
  excited: { source: require('@/assets/images/evy/excited.webp'), aspect: 367 / 640 },
  'in-love': { source: require('@/assets/images/evy/in-love.webp'), aspect: 353 / 640 },
  cheerful: { source: require('@/assets/images/evy/cheerful.webp'), aspect: 363 / 640 },
  surprised: { source: require('@/assets/images/evy/surprised.webp'), aspect: 376 / 640 },
  thinking: { source: require('@/assets/images/evy/thinking.webp'), aspect: 364 / 640 },
  sleepy: { source: require('@/assets/images/evy/sleepy.webp'), aspect: 615 / 640 },
  sorry: { source: require('@/assets/images/evy/sorry.webp'), aspect: 640 / 587 },
  listening: { source: require('@/assets/images/evy/listening.webp'), aspect: 365 / 640 },
  question: { source: require('@/assets/images/evy/question.webp'), aspect: 364 / 640 },
  milestone: { source: require('@/assets/images/evy/milestone.webp'), aspect: 357 / 640 },
  memories: { source: require('@/assets/images/evy/memories.webp'), aspect: 365 / 640 },
  'date-plans': { source: require('@/assets/images/evy/date-plans.webp'), aspect: 364 / 640 },
  'love-notes': { source: require('@/assets/images/evy/love-notes.webp'), aspect: 363 / 640 },
  anniversary: { source: require('@/assets/images/evy/anniversary.webp'), aspect: 365 / 640 },
  'bucket-list': { source: require('@/assets/images/evy/bucket-list.webp'), aspect: 449 / 640 },
  'time-capsule': { source: require('@/assets/images/evy/time-capsule.webp'), aspect: 364 / 640 },
  challenges: { source: require('@/assets/images/evy/challenges.webp'), aspect: 388 / 640 },
  reminders: { source: require('@/assets/images/evy/reminders.webp'), aspect: 404 / 640 },
  default: { source: require('@/assets/images/evy/default.webp'), aspect: 365 / 640 },
  standing: { source: require('@/assets/images/evy/standing.webp'), aspect: 337 / 640 },
  flying: { source: require('@/assets/images/evy/flying.webp'), aspect: 371 / 640 },
};

/** Her head alone (owner, 2026-11-23), for small places: list rows, tiles, badges, notifications. */
export type EvyHeadFeeling =
  | 'content'
  | 'happy'
  | 'love'
  | 'excited'
  | 'wink'
  | 'surprised'
  | 'thinking'
  | 'listening'
  | 'sorry'
  | 'sleepy';

const HEADS: Record<EvyHeadFeeling, { source: ImageSource; aspect: number }> = {
  content: { source: require('@/assets/images/evy/head-content.webp'), aspect: 501 / 640 },
  happy: { source: require('@/assets/images/evy/head-happy.webp'), aspect: 499 / 640 },
  love: { source: require('@/assets/images/evy/head-love.webp'), aspect: 509 / 640 },
  excited: { source: require('@/assets/images/evy/head-excited.webp'), aspect: 506 / 640 },
  wink: { source: require('@/assets/images/evy/head-wink.webp'), aspect: 497 / 640 },
  surprised: { source: require('@/assets/images/evy/head-surprised.webp'), aspect: 498 / 640 },
  thinking: { source: require('@/assets/images/evy/head-thinking.webp'), aspect: 510 / 640 },
  listening: { source: require('@/assets/images/evy/head-listening.webp'), aspect: 505 / 640 },
  sorry: { source: require('@/assets/images/evy/head-sorry.webp'), aspect: 640 / 355 },
  sleepy: { source: require('@/assets/images/evy/head-sleepy.webp'), aspect: 640 / 342 },
};

export type EvyProps = {
  pose: EvyPose;
  /** The box she's fitted into (the longer side of the pose fills it); 140 by default. */
  size?: number;
  /** Decorative by default (the words beside her say it all); give a label where she carries meaning on her own. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** Evy in one of her poses, fitted inside a `size` square. */
export function Evy({ pose, ...rest }: EvyProps) {
  return <Fitted art={POSES[pose]} {...rest} />;
}

export type EvyHeadProps = Omit<EvyProps, 'pose'> & {
  feeling?: EvyHeadFeeling;
};

/** Evy's head alone, fitted inside a `size` square (her ears included); `content` by default. */
export function EvyHead({ feeling = 'content', ...rest }: EvyHeadProps) {
  return <Fitted art={HEADS[feeling]} {...rest} />;
}

export type EvyBadgeProps = {
  /** The circle's diameter; her head takes about two thirds of it, so she sits well inside and never near the rim. */
  size?: number;
  feeling?: EvyHeadFeeling;
  style?: StyleProp<ViewStyle>;
};

/** Evy's head on a soft round tile, sized like the icon tiles beside it (Connect's Ask Evy). Decorative. */
export function EvyBadge({ size = 48, feeling = 'happy', style }: EvyBadgeProps) {
  const theme = useTheme();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }, style]}>
      <EvyHead feeling={feeling} size={Math.round(size * HEAD_IN_BADGE)} />
    </View>
  );
}

/** How much of a badge's width her head's height takes: her ears reach the top, so she needs air all round. */
export const HEAD_IN_BADGE = 0.66;

function Fitted({ art, size = 140, accessibilityLabel, style }: Omit<EvyProps, 'pose'> & { art: { source: ImageSource; aspect: number } }) {
  const { source, aspect } = art;
  const width = aspect >= 1 ? size : size * aspect;
  const height = aspect >= 1 ? size / aspect : size;
  const labelled = !!accessibilityLabel;
  return (
    <View accessible={labelled} accessibilityRole={labelled ? 'image' : undefined} accessibilityLabel={accessibilityLabel} importantForAccessibility={labelled ? 'yes' : 'no-hide-descendants'} style={[{ width, height }, style]}>
      <Image source={source} style={styles.fill} contentFit="contain" accessible={false} />
    </View>
  );
}

export type EvyAvatarProps = {
  size?: number;
  /** Decorative by default (beside her name, "Evy"); give a label where the avatar stands alone. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** Evy's round portrait, for the companion's chat and "Ask Evy". */
export function EvyAvatar({ size = 40, accessibilityLabel, style }: EvyAvatarProps) {
  const labelled = !!accessibilityLabel;
  return (
    <View
      accessible={labelled}
      accessibilityRole={labelled ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={labelled ? 'yes' : 'no-hide-descendants'}
      style={[{ width: size, height: size, borderRadius: size / 2 }, styles.round, style]}>
      <Image source={require('@/assets/images/evy/avatar.webp')} style={styles.fill} contentFit="cover" accessible={false} />
    </View>
  );
}

export type LogoMarkProps = {
  /** The mark's height; its width follows its shape. */
  size: number;
  /** A theme color for the mark; the accent by default. */
  color?: ThemeColor;
  /** A fixed color instead (white on a photo). */
  tint?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** The EverUs mark, drawn from vector curves (sharp at any size), in the accent by default. */
export function LogoMark({ size, color = 'primary', tint, accessibilityLabel, style }: LogoMarkProps) {
  const theme = useTheme();
  const ink = tint ?? theme[color === 'primary' ? 'primaryText' : color];
  const labelled = !!accessibilityLabel;
  return (
    <View accessible={labelled} accessibilityRole={labelled ? 'image' : undefined} accessibilityLabel={accessibilityLabel} style={[{ width: size * LOGO_ASPECT, height: size }, style]}>
      <Svg width="100%" height="100%" viewBox={LOGO_VIEWBOX}>
        <Path d={LOGO_PATH} fill={ink} fillRule="evenodd" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    width: '100%',
    height: '100%',
  },
  round: {
    overflow: 'hidden',
  },
});
