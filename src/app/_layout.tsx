import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, useNavigationContainerRef } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { headerCloseOptions } from '@/components/header-close-button';
import { SideInsetsFrame } from '@/components/side-insets-frame';
import { ViewportCover } from '@/components/viewport-cover';
import { ThemeSettingsProvider } from '@/constants/theme-settings';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useStackHeaderOptions } from '@/hooks/use-stack-header-options';
import { useTheme } from '@/hooks/use-theme';
import { initMonitoring, navigationIntegration, Sentry } from '@/lib/monitoring';
import { AnalyticsSync } from '@/features/analytics';
import { CoupleSync } from '@/features/couple';
import { MilestoneReminders } from '@/features/milestones';
import { NotesReminders } from '@/features/capsules';
import { NoteSentHost, PartnerArrivals } from '@/features/notes';
import { ConnectReminders } from '@/features/connect';
import { TimeZoneSync } from '@/features/distance';
import { PushRegistration } from '@/features/notify';
import { MoneyAlerts } from '@/features/money';
import { PlanReminders } from '@/features/plans';
import { RatingPromptHost, ReviewTracker } from '@/features/review';
import { WhatsNewHost } from '@/features/whats-new';
import { ProCelebrationHost, SubscriptionSync, useAppliedAccent, usePlan } from '@/features/subscription';
import { WatchSync } from '@/features/watch';
import { WidgetSync } from '@/features/widgets';
import { CloudAutoRestore, CloudBackupSync } from '@/features/us';
import { SHEET_PRESENTATION, storyStackScreens } from '@/features/story';
import { DataProviders } from '@/providers';
import { useAppSelector } from '@/store/hooks';
import { selectAccent, selectAppearance, selectDemo, selectWallpaper } from '@/store/settings-slice';

// First, so a crash anywhere during startup is reported too.
initMonitoring();

// Inter and Playfair are embedded by the expo-font plugin (app.json), so they're there before the first frame.
SplashScreen.preventAutoHideAsync();

/**
 * The root: gestures, data (Redux, React Query, SQLite: nothing below renders until the database is migrated), the
 * owner's saved appearance and accent, and the navigation stack.
 */
function RootLayout() {
  const navigationRef = useNavigationContainerRef();
  useEffect(() => {
    navigationIntegration.registerNavigationContainer(navigationRef);
  }, [navigationRef]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <DataProviders>
        <SavedThemeSettings>
          <AppNavigator />
        </SavedThemeSettings>
        <BackgroundRunners />
      </DataProviders>
    </GestureHandlerRootView>
  );
}

/**
 * Background runners (they render nothing). In demo the sample couple must never reach the server, the partner, the
 * phone's notifications or its widgets, so only the plan check runs then.
 */
function BackgroundRunners() {
  const demo = useAppSelector(selectDemo);
  return (
    <>
      <SubscriptionSync />
      {/* Mounted in demo too: it registers demo_mode, so the sample couple can be left out of the numbers. */}
      <AnalyticsSync />
      {/* Counts days, sessions and reported errors for the rating question (counts only, on this phone; in demo nothing else counts). */}
      <ReviewTracker />
      {!demo && (
        <>
          <CoupleSync />
          <MilestoneReminders />
          <NotesReminders />
          <ConnectReminders />
          <PlanReminders />
          <TimeZoneSync />
          <MoneyAlerts />
          <PushRegistration />
          <PlanWidgets />
          <WatchSync />
          <CloudBackupSync />
          <CloudAutoRestore />
        </>
      )}
    </>
  );
}

/** Widgets follow the plan; while the plan is still loading they stay unlocked so nothing flashes locked. */
function PlanWidgets() {
  const { plus, loading } = usePlan();
  return <WidgetSync plus={plus || loading} />;
}

function SavedThemeSettings({ children }: { children: React.ReactNode }) {
  const appearance = useAppSelector(selectAppearance);
  const wallpaper = useAppSelector(selectWallpaper);
  // Free draws Rose; the saved colour stays and comes back with Plus.
  const accent = useAppliedAccent(useAppSelector(selectAccent));
  return (
    <ThemeSettingsProvider appearance={appearance} accent={accent} wallpaper={wallpaper}>
      {children}
    </ThemeSettingsProvider>
  );
}

function AppNavigator() {
  const scheme = useColorScheme();
  const colors = useTheme();
  const headerOptions = useStackHeaderOptions();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: { ...base.colors, primary: colors.primaryText, background: colors.background, card: colors.background, text: colors.text, border: colors.border },
  };

  // The native root view's color, so sheets and transitions never flash white in dark mode.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  return (
    <ThemeProvider value={navigationTheme}>
      {/* Android (edge to edge): expo-status-bar sets the icons. iOS ignores it (each screen chooses its own status bar),
          so every screen also gets the theme's style as an option: that's what follows a manual Dark choice there. */}
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {/* Each screen gets only the side insets it overlaps: on the iPhone Duo the vertical bars take 84 pt of the right edge,
          which a centered page sheet never reaches. */}
      <Stack screenOptions={{ ...headerOptions, statusBarStyle: scheme === 'dark' ? 'light' : 'dark' }} screenLayout={({ children }) => <SideInsetsFrame>{children}</SideInsetsFrame>}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {/* The private space draws its own stack (and its lock cover) inside. */}
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false, animation: 'none' }} />
        <Stack.Screen name="private" options={{ headerShown: false }} />
        <Stack.Screen name="milestones" options={{ headerShown: false }} />
        {storyStackScreens()}
        <Stack.Screen name="paywall" options={{ ...SHEET_PRESENTATION, headerShown: false }} />
        {/* Composers open as sheets (iOS page sheet, Android modal). Every sheet closes with the round X, never a back arrow (owner,
            2026-11-25): it is given here, so a composer that sets only its title still gets it; a screen can still set its own. */}
        {['notes/new', 'open-when/new', 'capsules/new', 'capsules/add', 'us/profile', 'us/couple', 'us/distance', 'us/visit-form', 'us/feedback', 'whats-new', 'plan/new', 'money/budget-form', 'money/expense-form', 'money/savings-form', 'money/savings-entry-form'].map((name) => (
          <Stack.Screen key={name} name={name} options={{ ...SHEET_PRESENTATION, ...headerCloseOptions({ onPress: () => router.back() }) }} />
        ))}
        {/* Ask Evy opens straight into the chat as a sheet; a second link while it is open focuses it (as Pawfetti's Sam). */}
        {/* The heart lamp is a stage like a love letter's: the app blurred behind it, the heart on it, a round close button (owner, 2026-11-24). */}
        <Stack.Screen name="lamp" options={{ headerShown: false, presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} dangerouslySingular />
        <Stack.Screen name="companion/index" options={SHEET_PRESENTATION} dangerouslySingular />
        <Stack.Screen name="companion/chat" options={SHEET_PRESENTATION} />
      </Stack>
      {/* Hides the half-switched layout for a moment when the iPhone Duo folds or opens (see the component). */}
      <ViewportCover />
      {/* A love note or pulse from the partner, the moment it lands (whether or not a push got through). */}
      {/* Mounted in demo too, for Settings → Developer's sample cards only (it never announces real arrivals in demo). */}
      <PartnerArrivals />
      {/* "Love note sent", once the composer's sheet has closed. */}
      <NoteSentHost />
      {/* Evy and confetti once Pro is bought (the paywall closes first). */}
      <ProCelebrationHost />
      {/* The release notes once after an update, on Home (not in demo). */}
      <WhatsNewHost />
      {/* "Enjoying EverUs?", only after something the couple finished and only on a calm screen (Home or Plans). */}
      <RatingPromptHost />
    </ThemeProvider>
  );
}

/** Sentry's wrapper reports native crashes and unhandled errors from the root, and names each error's screen. */
export default Sentry.wrap(RootLayout);

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
