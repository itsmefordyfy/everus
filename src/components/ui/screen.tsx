import { createContext, use, useEffect, useImperativeHandle, useRef, type ReactNode, type Ref } from 'react';
import { ScrollView, StyleSheet, TextInput, View, type HostInstance, type ScrollViewInstance, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTabBarOnTop } from '@/hooks/use-tab-bar-on-top';
import { useTheme } from '@/hooks/use-theme';

import { ThemeWallpaper } from './theme-wallpaper';
import { useKeyboardOverlap } from './use-keyboard-overlap';

export type ScreenVariant = 'stack' | 'tab';

export type ScreenProps = Omit<ScrollViewProps, 'contentContainerStyle'> & {
  children: ReactNode;
  /**
   * `stack`: below a native header, which supplies the top inset.
   * `tab`: a tab root with no header, so pad for the status bar and tab bar.
   */
  variant?: ScreenVariant;
  /** Content pinned below the scroll area, e.g. a form's Save button. */
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** The theme wallpaper behind the page: on for a tab root by default, off for anything else (an onboarding step is a tab-style page with its own look). */
  wallpaper?: boolean;
  /** What a form can ask of its screen: bring a field into view (the first invalid one, on Save). */
  ref?: Ref<ScreenHandle>;
  /**
   * Called when the reader nears the end (and when everything already fits), so a long list can draw its next page
   * (`usePagedList`). Safe to call often: the list ignores a request while one is pending.
   */
  onEndReached?: () => void;
};

export type ScreenHandle = {
  /** Scrolls so `view` sits in the upper part of what's visible. */
  reveal: (view: HostInstance | null) => void;
};

const RevealContext = createContext<ScreenHandle['reveal'] | null>(null);

/** The enclosing Screen's `reveal`, for a field whose content grows under it and must be scrolled into view; null outside a Screen. */
export function useScreenReveal(): ScreenHandle['reveal'] | null {
  return use(RevealContext);
}

/**
 * Lets the scroll area finish shrinking above the keyboard before the focused field is measured; then once more, after
 * Android's own scroll to the focused field, which measured mid-way left the field under Save (Bubblie).
 */
const KEYBOARD_SCROLL_DELAYS_MS = [80, 450];

/**
 * The standard scrolling screen: safe-area padding, a readable max width on tablets, keyboard handling and a pinned
 * footer. Uses the native header's automatic content insets on iOS.
 */
/** How close to the end (in points) counts as reaching it: about two screens of rows ahead, so the next page is ready. */
const END_REACHED_PX = 800;

export function Screen({ children, footer, variant = 'stack', contentStyle, wallpaper = variant === 'tab', ref, onEndReached, ...rest }: ScreenProps) {
  const theme = useTheme();
  const padding = useScreenPadding(variant, !!footer);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const rootRef = useRef<HostInstance>(null);
  const offset = useRef(0);
  const viewportHeight = useRef(0);
  // Room for the keyboard: it lifts the footer (Save) above the keyboard and shrinks the scroll area to what's still
  // visible. Android page sheets need it whatever the screen (the system can't move them out of the way); on iOS only a
  // screen with a footer, which nothing else moves.
  const keyboardOverlap = useKeyboardOverlap(rootRef, { ios: !!footer, reachesBottom: true });

  const reveal = (view: HostInstance | null) => {
    if (!view) return;
    rootRef.current?.measureInWindow((_x, rootY) => {
      view.measureInWindow((_viewX, viewY) => {
        // A quarter down the visible area: clear of a header drawn over the content (iOS).
        const target = offset.current + viewY - rootY - viewportHeight.current / 4;
        scrollRef.current?.scrollTo({ y: Math.max(0, target), animated: true });
      });
    });
  };
  useImperativeHandle(ref, () => ({ reveal }));

  // Once the scroll area has shrunk above the keyboard, bring the field being typed in into view (a full-screen page
  // gets this from the system; a sheet doesn't).
  useEffect(() => {
    if (keyboardOverlap === 0) return;
    const bringIntoView = () => {
      const input = TextInput.State.currentlyFocusedInput();
      rootRef.current?.measureInWindow((_x, rootY) => {
        const visibleBottom = rootY + viewportHeight.current;
        input?.measureInWindow((_inputX, inputY, _inputWidth, inputHeight) => {
          const hidden = inputY + inputHeight + Spacing.three - visibleBottom;
          // Above the top: an earlier measurement, taken while the sheet was still sliding in, scrolled too far.
          const above = rootY + Spacing.three - inputY;
          if (hidden > 0) scrollRef.current?.scrollTo({ y: offset.current + hidden, animated: true });
          else if (above > 0) scrollRef.current?.scrollTo({ y: Math.max(0, offset.current - above), animated: true });
        });
      });
    };
    const timers = KEYBOARD_SCROLL_DELAYS_MS.map((ms) => setTimeout(bringIntoView, ms));
    return () => timers.forEach(clearTimeout);
  }, [keyboardOverlap]);

  return (
    <View ref={rootRef} style={[styles.root, { backgroundColor: theme.background, paddingBottom: keyboardOverlap }]}>
      {wallpaper && <ThemeWallpaper />}
      <ScrollView
        ref={scrollRef}
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
          offset.current = contentOffset.y;
          if (onEndReached && contentSize.height - (contentOffset.y + layoutMeasurement.height) < END_REACHED_PX) onEndReached();
        }}
        onLayout={(event) => {
          viewportHeight.current = event.nativeEvent.layout.height;
        }}
        onContentSizeChange={(_width, height) => {
          // A page that doesn't fill the screen yet can't be scrolled to its end: ask for the next one straight away.
          if (onEndReached && viewportHeight.current > 0 && height < viewportHeight.current + END_REACHED_PX) onEndReached();
        }}
        scrollEventThrottle={32}
        contentInsetAdjustmentBehavior={variant === 'stack' ? 'automatic' : 'never'}
        keyboardShouldPersistTaps="handled"
        // Android page sheets: lets the sheet see this scroll, so dragging down scrolls back up through the form and only
        // closes the sheet once it's at the top (as on iOS).
        nestedScrollEnabled
        // iOS: scroll the focused field above the keyboard instead of typing behind it. A screen with a footer is shrunk
        // above the keyboard instead (above), and an inset as well would leave a keyboard's height of blank space.
        automaticallyAdjustKeyboardInsets={!footer}
        keyboardDismissMode="interactive"
        contentContainerStyle={[styles.content, { paddingTop: padding.paddingTop, paddingBottom: padding.paddingBottom, paddingLeft: padding.paddingLeft, paddingRight: padding.paddingRight }, contentStyle]}
        {...rest}>
        <RevealContext value={reveal}>{children}</RevealContext>
      </ScrollView>
      {footer && (
        <View
          style={[
            styles.footer,
            {
              // Over the keyboard, the home-indicator room below the button isn't needed.
              paddingBottom: keyboardOverlap > 0 ? Spacing.two : padding.footerBottom,
              paddingLeft: padding.paddingLeft,
              paddingRight: padding.paddingRight,
              backgroundColor: theme.background,
              borderColor: theme.border,
            },
          ]}>
          {footer}
        </View>
      )}
    </View>
  );
}

/** Content padding for scrollable screens and lists, shared so FlatList screens match `Screen`. */
export function useScreenPadding(variant: ScreenVariant, hasFooter = false) {
  const insets = useSafeAreaInsets();
  const tabBarOnTop = useTabBarOnTop();
  // iOS: the system tab bar floats over the screen, so a tab root clears it and the home indicator. Android: the app's
  // bottom bar sits under the screen and already covers the navigation bar, so a tab root clears neither.
  const tabBottom = process.env.EXPO_OS === 'android' ? 0 : insets.bottom + (tabBarOnTop ? 0 : BottomTabInset);
  return {
    paddingTop: variant === 'tab' ? insets.top + Spacing.three : Spacing.three,
    paddingBottom: hasFooter ? Spacing.four : (variant === 'tab' ? tabBottom : insets.bottom) + Spacing.five,
    footerBottom: insets.bottom + Spacing.two,
    paddingLeft: insets.left + Spacing.three,
    paddingRight: insets.right + Spacing.three,
  };
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    gap: Spacing.four,
    padding: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  footer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
