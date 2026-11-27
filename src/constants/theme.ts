/**
 * EverUs's design tokens (the owner's brief, 2026-11-22: docs/superpowers/specs/2026-11-22-everus-design-system.md).
 * Romantic but sophisticated: warm ivory pages, white cards, burgundy for the one main action, dusty rose and mauve as
 * quiet accents, Playfair Display headings over Inter text. No pink gradients, no heart overload.
 *
 * Every color a screen uses is a token here, in both modes. The brief's values are used as given; the tokens it doesn't
 * list were derived and checked against WCAG 2.1 AA (measured 2026-11-22):
 * - Light `text` #343039 is 12.1:1 on the page; `textSecondary` #6E6878 5.0:1 on the page and 4.6:1 on the blush and
 *   selected fills. The brief's mauve #A98A9B is only 2.9:1 on the page, so it stays a decorative fill (`mauve`) and
 *   placeholders use `textTertiary` #8E8495 (3.3:1: hints and placeholders, never body text).
 * - Burgundy `primary` #713B4C carries white ink at 8.6:1 and reads as text at 8.1:1 on the page, 7.3:1 on blush.
 * - The brief's success #6E927C, warning #D5A46B and error #C76B73 are under 4.5:1 as text on white (3.5, 2.3, 3.6), so
 *   they are the `success` / `warning` / `error` fills, and text and icons use darker inks: `statusOk` #4A6E58 (5.7:1),
 *   `statusWarn` #875A1F (6.0:1), `statusDanger` / `danger` #A4434D (6.0:1), each 4.9:1 or more on its own soft fill.
 * - Dark: page #19171C and surface #25212A as given; `text` #F6EFF1 13.9:1 on the surface, `textSecondary` #B9AEBB
 *   7.4:1, `textTertiary` #8F8494 4.4:1. Muted rose `primary` #D69AA9 is 6.8:1 as text on the surface and carries the
 *   page color as ink at 7.7:1. Status inks are 7:1 or more on the surface.
 *
 * Dark mode is its own set (the brief: "not an inversion"): deep charcoal pages, dark-plum surfaces a step above them,
 * the surface's step carrying the depth that shadows give in light mode.
 */

import { Platform } from 'react-native';

/** The brief's palette exactly as given; screens use the role tokens below, never these directly. */
export const Palette = {
  ivory: '#FAF7F2',
  blush: '#F7E9EE',
  softRose: '#E8BFC7',
  dustyPink: '#C98798',
  burgundy: '#713B4C',
  mauve: '#A98A9B',
  ink: '#343039',
  inkSecondary: '#6E6878',
  white: '#FFFFFF',
  divider: '#EEE7E5',
  success: '#6E927C',
  warning: '#D5A46B',
  error: '#C76B73',
  charcoal: '#19171C',
  plum: '#25212A',
  mutedRose: '#D69AA9',
  darkText: '#F6EFF1',
  darkDivider: '#39323C',
} as const;

const light = {
  text: Palette.ink,
  textSecondary: Palette.inkSecondary,
  /** Placeholders, disabled text, hairline hints: 3.3:1, never body text. */
  textTertiary: '#8E8495',
  background: Palette.ivory,
  /** The brief's backgroundSecondary: a blush band behind a hero, a highlighted section. */
  backgroundSecondary: Palette.blush,
  /** Cards, sheets, list rows, dialogs (the brief's "card" / dark "surface"). */
  backgroundElement: Palette.white,
  /** A pressed or selected row, an input's fill, a neutral chip. */
  backgroundSelected: '#F1ECE6',
  /** The selected tab's indicator (Android's bottom bar; iOS draws its own). */
  tabSelected: Palette.blush,
  /** The brief's divider: hairlines between rows, a field's outline. */
  border: Palette.divider,
  /** Burgundy: the one main action, the active tab, key highlights. White ink on it. */
  primary: Palette.burgundy,
  /** The accent as text or an icon (the same burgundy in light mode; ThemedText maps `primary` to it). */
  primaryText: Palette.burgundy,
  onPrimary: Palette.white,
  /** A soft tint of the accent: an icon's well, a selected chip, a secondary button. */
  primarySoft: Palette.blush,
  /** Decorative accents from the brief (illustration fills, an initials well); never text. */
  softRose: Palette.softRose,
  dustyPink: Palette.dustyPink,
  mauve: Palette.mauve,
  toggleOn: Palette.burgundy,
  toggleOff: '#DCD4D6',
  /** The brief's status colors, as fills (badges' dots, progress, chart marks); text uses the status inks below. */
  success: Palette.success,
  warning: Palette.warning,
  error: Palette.error,
  statusOk: '#4A6E58',
  statusOkSoft: '#E8F0EA',
  statusWarn: '#875A1F',
  statusWarnSoft: '#F9EEDF',
  statusDanger: '#A4434D',
  statusDangerSoft: '#FBEAEB',
  danger: '#A4434D',
  overlay: 'rgba(30, 24, 32, 0.4)',
  /** Android's touch ripple. */
  ripple: 'rgba(113, 59, 76, 0.12)',
  /** Cards: a soft, low shadow instead of a border (the brief: one or the other). */
  shadowCard: '0 2px 14px rgba(52, 48, 57, 0.06)',
  shadowRaised: '0 8px 28px rgba(52, 48, 57, 0.12)',
};

export type ThemeColor = keyof typeof light;
export type ThemeColors = Record<ThemeColor, string>;

const dark: ThemeColors = {
  text: Palette.darkText,
  textSecondary: '#B9AEBB',
  textTertiary: '#8F8494',
  background: Palette.charcoal,
  backgroundSecondary: '#211D25',
  backgroundElement: Palette.plum,
  backgroundSelected: '#2F2A35',
  tabSelected: '#3A2B33',
  border: Palette.darkDivider,
  primary: Palette.mutedRose,
  primaryText: Palette.mutedRose,
  onPrimary: Palette.charcoal,
  primarySoft: '#3A2B33',
  softRose: '#5A3E48',
  dustyPink: '#B67C8B',
  mauve: Palette.mauve,
  toggleOn: '#B9707F',
  toggleOff: '#4A4250',
  success: '#7FA68E',
  warning: '#C99A5F',
  error: '#C76B73',
  statusOk: '#9CC4AC',
  statusOkSoft: '#22322A',
  statusWarn: '#E6BE8A',
  statusWarnSoft: '#372D1F',
  statusDanger: '#E89AA1',
  statusDangerSoft: '#3B2326',
  danger: '#E89AA1',
  overlay: 'rgba(0, 0, 0, 0.6)',
  ripple: 'rgba(246, 239, 241, 0.12)',
  shadowCard: '0 1px 3px rgba(0, 0, 0, 0.35)',
  shadowRaised: '0 8px 28px rgba(0, 0, 0, 0.5)',
};

/** The default (rose) palette for each mode; `useTheme()` lays the chosen accent over it. */
export const Colors: { light: ThemeColors; dark: ThemeColors } = { light, dark };

export type ColorSchemeName = keyof typeof Colors;

/** The tokens an accent changes: the primary family only, so pages, text and status colors stay the brand's. */
export type AccentColors = Pick<ThemeColors, 'primary' | 'primaryText' | 'onPrimary' | 'primarySoft' | 'tabSelected' | 'toggleOn' | 'ripple'>;

export type AccentName = 'rose' | 'lavender' | 'ocean' | 'sunset' | 'sage';

/**
 * The app's themes. Rose is the brief's burgundy and muted rose (the default, and the free one); the others are muted,
 * grown-up hues on the same ivory and charcoal pages. Measured 2026-11-22: every light `primary` carries white ink at
 * 6.9:1 or more and reads as text at 6.4:1 or more on the page; every dark `primary` reads at 6.8:1 or more on the
 * surface and carries the page color as ink at 7.7:1 or more.
 */
export const ACCENTS: Record<AccentName, { light: AccentColors; dark: AccentColors }> = {
  rose: {
    light: accentOf(light),
    dark: accentOf(dark),
  },
  lavender: {
    light: { primary: '#5B4A78', primaryText: '#5B4A78', onPrimary: Palette.white, primarySoft: '#EEEAF5', tabSelected: '#EEEAF5', toggleOn: '#5B4A78', ripple: 'rgba(91, 74, 120, 0.12)' },
    dark: { primary: '#B6A6D8', primaryText: '#B6A6D8', onPrimary: Palette.charcoal, primarySoft: '#2E2939', tabSelected: '#2E2939', toggleOn: '#8A78B4', ripple: 'rgba(246, 239, 241, 0.12)' },
  },
  ocean: {
    light: { primary: '#2E5466', primaryText: '#2E5466', onPrimary: Palette.white, primarySoft: '#E5EEF1', tabSelected: '#E5EEF1', toggleOn: '#2E5466', ripple: 'rgba(46, 84, 102, 0.12)' },
    dark: { primary: '#93BACB', primaryText: '#93BACB', onPrimary: Palette.charcoal, primarySoft: '#1F2B31', tabSelected: '#1F2B31', toggleOn: '#5F8DA1', ripple: 'rgba(246, 239, 241, 0.12)' },
  },
  sunset: {
    light: { primary: '#8A4632', primaryText: '#8A4632', onPrimary: Palette.white, primarySoft: '#F7E8E1', tabSelected: '#F7E8E1', toggleOn: '#8A4632', ripple: 'rgba(138, 70, 50, 0.12)' },
    dark: { primary: '#E2A68E', primaryText: '#E2A68E', onPrimary: Palette.charcoal, primarySoft: '#35251F', tabSelected: '#35251F', toggleOn: '#B87760', ripple: 'rgba(246, 239, 241, 0.12)' },
  },
  sage: {
    light: { primary: '#46604F', primaryText: '#46604F', onPrimary: Palette.white, primarySoft: '#E7EFE9', tabSelected: '#E7EFE9', toggleOn: '#46604F', ripple: 'rgba(70, 96, 79, 0.12)' },
    dark: { primary: '#A7C5AF', primaryText: '#A7C5AF', onPrimary: Palette.charcoal, primarySoft: '#232E27', tabSelected: '#232E27', toggleOn: '#6F917A', ripple: 'rgba(246, 239, 241, 0.12)' },
  },
};

export const DEFAULT_ACCENT: AccentName = 'rose';
export const ACCENT_NAMES: readonly AccentName[] = ['rose', 'lavender', 'ocean', 'sunset', 'sage'];

function accentOf(colors: ThemeColors): AccentColors {
  const { primary, primaryText, onPrimary, primarySoft, tabSelected, toggleOn, ripple } = colors;
  return { primary, primaryText, onPrimary, primarySoft, tabSelected, toggleOn, ripple };
}

/** The palette for a mode with an accent laid over it. */
export function themeColors(scheme: ColorSchemeName, accent: AccentName = DEFAULT_ACCENT): ThemeColors {
  return { ...Colors[scheme], ...ACCENTS[accent][scheme] };
}

/**
 * Playfair Display for headings (its italic for decorative dates and special messages) and Inter for everything else.
 * Both are bundled by the expo-font plugin (app.json, a file per weight), so they're there before the first frame. iOS
 * finds a family by its real name (read with CoreText: "Playfair Display", "Inter") and picks the face from `fontWeight`
 * and `fontStyle`; Android by the `fontFamily` given in the plugin. A new weight means a file in the plugin and a native
 * rebuild.
 */
export const Fonts = Platform.select({
  ios: { sans: 'Inter', serif: 'Playfair Display', mono: 'ui-monospace' },
  android: { sans: 'Inter', serif: 'PlayfairDisplay', mono: 'monospace' },
  default: { sans: 'Inter', serif: 'Playfair Display', mono: 'monospace' },
});

const TABULAR: 'tabular-nums'[] = ['tabular-nums'];

/**
 * The type scale: one entry per role, the only place sizes, weights and families live (ThemedText spreads them).
 * Playfair: `display` (the couple's names on Home), `largeTitle` (tab titles), `title`, `section`; its italic: `date`,
 * `special`. Inter: everything else. `figure` and `figureSmall` are Inter with tabular digits for counters.
 */
export const Typography = {
  display: { fontFamily: Fonts.serif, fontSize: 36, lineHeight: 44, fontWeight: 600, letterSpacing: -0.3 },
  largeTitle: { fontFamily: Fonts.serif, fontSize: 30, lineHeight: 38, fontWeight: 600, letterSpacing: -0.2 },
  title: { fontFamily: Fonts.serif, fontSize: 24, lineHeight: 31, fontWeight: 600 },
  section: { fontFamily: Fonts.serif, fontSize: 20, lineHeight: 27, fontWeight: 600 },
  cardTitle: { fontFamily: Fonts.sans, fontSize: 16, lineHeight: 22, fontWeight: 600 },
  body: { fontFamily: Fonts.sans, fontSize: 16, lineHeight: 24, fontWeight: 400 },
  bodySemiBold: { fontFamily: Fonts.sans, fontSize: 16, lineHeight: 24, fontWeight: 600 },
  secondary: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, fontWeight: 400 },
  secondarySemiBold: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, fontWeight: 600 },
  label: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, fontWeight: 500 },
  caption: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 16, fontWeight: 500, letterSpacing: 0.1 },
  /** Group titles over a settings card; the component uppercases the words, not the token. */
  overline: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 16, fontWeight: 600, letterSpacing: 0.8 },
  button: { fontFamily: Fonts.sans, fontSize: 16, lineHeight: 22, fontWeight: 600 },
  link: { fontFamily: Fonts.sans, fontSize: 16, lineHeight: 24, fontWeight: 600 },
  /** The big counters (days together, the countdown to an anniversary): ExtraBold with tabular digits. */
  figure: { fontFamily: Fonts.sans, fontSize: 40, lineHeight: 46, fontWeight: 800, letterSpacing: -0.5, fontVariant: TABULAR },
  /** A number inside a card or row ("128 days", "3 of 7"). */
  figureSmall: { fontFamily: Fonts.sans, fontSize: 20, lineHeight: 26, fontWeight: 700, fontVariant: TABULAR },
  /** Decorative dates ("since 14 February 2021"). */
  date: { fontFamily: Fonts.serif, fontSize: 16, lineHeight: 22, fontWeight: 400, fontStyle: 'italic' },
  /** Special messages (a note's opening line, a milestone's words). */
  special: { fontFamily: Fonts.serif, fontSize: 20, lineHeight: 28, fontWeight: 400, fontStyle: 'italic' },
} as const;

export type TypographyRole = keyof typeof Typography;

/** The 8-point scale (2 and 4 for fine adjustments). */
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Cards 20, hero and photo cards 24, buttons and inputs 14 (rounded rectangles, not capsules), chips and pills 999. */
export const Radius = {
  small: 8,
  chip: 12,
  medium: 12,
  button: 14,
  input: 14,
  card: 20,
  large: 20,
  hero: 24,
  sheet: 28,
  pill: 999,
} as const;

/** Minimum touch target (Apple HIG / Material) for every pressable. */
export const MinTouchSize = 44;
export const ButtonHeight = 52;
export const ButtonHeightSmall = 36;
export const InputHeight = 50;

/** Icon sizes: one step per use, so glyphs keep the same weight everywhere. */
export const IconSize = {
  small: 16,
  medium: 20,
  large: 24,
  tile: 26,
} as const;

/** Lucide's outline weight across the app: a touch finer than its default 2, for the editorial look. */
export const IconStroke = 1.75;

/** The round soft tile an icon sits on in rows and cards. */
export const IconTileSize = 44;

/** Space above a sheet's title, so it clears the rounded top corners. */
export const SheetTopInset = Spacing.five;

/**
 * The tab bar's height above the home indicator. iOS: the system's floating bar, which content scrolls under, so tab
 * screens leave this room. Android: the app's bottom bar sits under the screen, not over it, so tab screens leave
 * nothing (see useScreenPadding).
 */
export const TabBarHeight = Platform.select({ ios: 50, default: 0 }) ?? 0;
/** Android's bottom navigation bar, without the system navigation area under it (icons only, so 64 dp rather than Material 3's 80 dp with labels). */
export const AndroidTabBarHeight = 64;
export const TabIconSize = 24;
/** Space tab screens leave at the bottom, so their last content clears the tab bar. */
export const BottomTabInset = TabBarHeight + Spacing.three;
/** How much of the screen a page sheet covers on Android, as the iPhone's page sheet does. */
export const PageSheetDetent = 0.98;
export const SheetCornerRadius = Radius.sheet + 8;
export const SheetMaxWidth = 640;
export const MaxContentWidth = 720;
/** The width a tab's content may take on a wide window (an iPad, the iPhone Duo's open screen at 951 pt), where 720 left wide margins. */
export const WideContentMaxWidth = 1100;
/** The content width from which tabs switch to their two-column layouts (an iPad, the iPhone Duo's open screen, a phone on its side). */
export const TwoUpMinWidth = 640;
/** The content width from which Home pairs cards two to a row though the screen is not yet wide enough for `TwoUpMinWidth` (the open Duo held upright, 637 pt of content). */
export const PairedMinWidth = 560;
/** The side inset from which the system's bars are taken to run along that edge (iPhone Duo, iOS 27.1: 84 pt on the right; an upright phone leaves 0). */
export const VerticalChromeMinInset = 56;

/** Fixed ink for text and controls over photos and the hero cover (the same in both modes). */
/** The paywall hero and Settings' upgrade card: the brand burgundy deepening, the same in both modes (so `HeroInk` ink sits on it). */
export const HeroGradient = ['#8A4A63', '#5A2840'] as const;

export const HeroInk = {
  text: '#FFFFFF',
  muted: 'rgba(255, 255, 255, 0.8)',
  glassBorder: 'rgba(255, 255, 255, 0.28)',
  glass: 'rgba(255, 255, 255, 0.18)',
  chip: 'rgba(25, 23, 28, 0.55)',
  /** Ink on the white button that sits on the gradient. */
  onLight: '#5A2840',
} as const;

/** Scrim over a photo that carries text: darker at the bottom, so `HeroInk` reads on any photo. */
export const PhotoScrim = {
  colors: ['rgba(25, 23, 28, 0)', 'rgba(25, 23, 28, 0.2)', 'rgba(25, 23, 28, 0.7)'],
  locations: [0, 0.45, 1],
} as const;

/** A full-screen photo's backdrop: black in both themes, like the Photos app. */
export const PhotoBackdrop = '#000000';

/**
 * Letter themes' colors (owner, 2026-11-23: "allow users to add background themes like heart, sky"): a soft gradient
 * for the frame around the letter and up to three marks for its pattern. The words always sit on the app's own paper
 * (`backgroundElement`) inset inside the frame, so they read in light and dark mode; the frame is the same in both, like
 * real stationery. Used by `LetterBackground` and the printed letter.
 */
export const LetterThemeColors = {
  hearts: { stops: ['#FBEFF2', '#F3D6DE'], mark: '#E2A3B3', mark2: '#C98798', mark3: '#F7E9EE' },
  sky: { stops: ['#CFE5F6', '#F3F9FE'], mark: '#FFFFFF', mark2: '#E6F1FB', mark3: '#B7D6EE' },
  roses: { stops: ['#FBF1F2', '#F2DADF'], mark: '#E0A2B1', mark2: '#B9677C', mark3: '#A9C3A1' },
  starry: { stops: ['#1E2242', '#3B2F57'], mark: '#FFFFFF', mark2: '#F3D48C', mark3: '#9C93C9' },
  sunset: { stops: ['#FFD8AE', '#F4A6A6', '#B993BD'], mark: '#FFF4E6', mark2: '#FFE2C4', mark3: '#FBD0C4' },
  kraft: { stops: ['#DCBF94', '#CDAA7C'], mark: '#B48F62', mark2: '#E8D2AF', mark3: '#9E7A50' },
  lavender: { stops: ['#F4EEFB', '#DFD2F3'], mark: '#B7A0E0', mark2: '#9A82CE', mark3: '#FFFFFF' },
  ocean: { stops: ['#D9F0F3', '#A6D3DF'], mark: '#FFFFFF', mark2: '#EAF8FA', mark3: '#7DB6C7' },
  garden: { stops: ['#F0F6E8', '#D2E5C3'], mark: '#9DC58B', mark2: '#7CAB69', mark3: '#F6D6DD' },
  confetti: { stops: ['#FFF7EE', '#FFE6EE'], mark: '#F2A5B8', mark2: '#8EC4EA', mark3: '#F4D273' },
  moonlight: { stops: ['#14213D', '#2D3F68'], mark: '#FFFFFF', mark2: '#F6E7B4', mark3: '#8FA3D1' },
  christmas: { stops: ['#F9E4E3', '#EFC3C3'], mark: '#B8353F', mark2: '#3F7D52', mark3: '#FFFFFF' },
  valentines: { stops: ['#FFE3EA', '#F8B6C9'], mark: '#E5486F', mark2: '#FFFFFF', mark3: '#F28BA5' },
  anniversary: { stops: ['#FBF3E4', '#EAD6AE'], mark: '#C9A24B', mark2: '#8C5A6B', mark3: '#FFFFFF' },
  halloween: { stops: ['#2B1B3D', '#4A2A5C'], mark: '#F28C28', mark2: '#F5E6C8', mark3: '#2B1B3D' },
  birthday: { stops: ['#FFF4D6', '#FFD9E6'], mark: '#F2668B', mark2: '#5DB7E8', mark3: '#FFC53D' },
  newyear: { stops: ['#1C2541', '#3A506B'], mark: '#F4D58D', mark2: '#FFFFFF', mark3: '#C0A062' },
  easter: { stops: ['#F3F9E8', '#E3F0FA'], mark: '#F7B6C8', mark2: '#B8DDF0', mark3: '#C9E4B4' },
  thanksgiving: { stops: ['#FBEEDB', '#F0CFA0'], mark: '#C8602B', mark2: '#9A3F1E', mark3: '#E3A93B' },
} as const;
