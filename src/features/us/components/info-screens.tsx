import { nativeApplicationVersion, nativeBuildVersion } from 'expo-application';
import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SettingsGroup } from '@/components/ui/settings-group';
import { ThemeSelector } from '@/components/ui/theme-selector';
import { Toggle } from '@/components/ui/toggle';
import { FACEBOOK_URL, LEGAL_URLS } from '@/constants/legal';
import { Spacing } from '@/constants/theme';
import { openLink } from '@/lib/open-link';
import { openStoreReview, storeReviewUrl } from '@/features/review';
import { useLockedAccents } from '@/features/subscription';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { accentChanged, appearanceChanged, selectAccent, selectAppearance, selectWallpaper, wallpaperChanged } from '@/store/settings-slice';

import { US_STRINGS } from '../strings';
import { BulletList } from './explain-list';
import { OtherAppsGroup } from './other-apps-group';

/** Appearance: System / Light / Dark and the theme color, saved in settings. */
export function AppearanceScreen() {
  const dispatch = useAppDispatch();
  const lockedAccents = useLockedAccents();
  const appearance = useAppSelector(selectAppearance);
  const accent = useAppSelector(selectAccent);
  const wallpaper = useAppSelector(selectWallpaper);
  return (
    <>
      <Stack.Screen options={{ title: US_STRINGS.appearance.title }} />
      <Screen>
        <SettingsGroup footer={US_STRINGS.appearance.footer}>
          <View style={styles.selector}>
            {/* Every color but Rose is EverUs Plus: locked swatches open the paywall; a color chosen on Plus stays saved. */}
            <ThemeSelector
              appearance={appearance}
              onAppearanceChange={(next) => dispatch(appearanceChanged(next))}
              accent={accent}
              onAccentChange={(next) => dispatch(accentChanged(next))}
              {...lockedAccents}
            />
          </View>
        </SettingsGroup>
        {/* The wallpaper switch moved here from the Settings home so that stays short (owner's request, 2026-11-27). */}
        <SettingsGroup>
          <ListRow
            icon="images"
            title={US_STRINGS.appearance.wallpaper}
            subtitle={wallpaper ? US_STRINGS.appearance.wallpaperOn : US_STRINGS.appearance.wallpaperOff}
            showChevron={false}
            trailing={<Toggle value={wallpaper} onValueChange={(next) => dispatch(wallpaperChanged(next))} accessibilityLabel={US_STRINGS.appearance.wallpaper} />}
          />
        </SettingsGroup>
      </Screen>
    </>
  );
}

/** Privacy, explained plainly: what's shared, what stays on this phone, how sharing works, and what Evy sees. */
export function PrivacyScreen() {
  const P = US_STRINGS.privacy;
  return (
    <>
      <Stack.Screen options={{ title: P.title }} />
      <Screen>
        <View style={styles.page}>
          <ThemedText type="largeTitle" accessibilityRole="header">
            {P.heading}
          </ThemedText>
          <ThemedText type="body" themeColor="textSecondary">
            {P.intro}
          </ThemedText>
          <Card style={styles.card}>
            <BulletList title={P.sharedTitle} items={P.shared} icon="users-round" />
          </Card>
          <Card style={styles.card}>
            <BulletList title={P.privateTitle} items={P.private} icon="lock" color="mauve" />
          </Card>
          <View style={styles.block}>
            <ThemedText type="section" accessibilityRole="header">
              {P.howTitle}
            </ThemedText>
            <ThemedText type="body" themeColor="textSecondary">
              {P.how}
            </ThemedText>
          </View>
          <View style={styles.block}>
            <ThemedText type="section" accessibilityRole="header">
              {P.aiTitle}
            </ThemedText>
            <ThemedText type="body" themeColor="textSecondary">
              {P.ai}
            </ThemedText>
          </View>
          <SettingsGroup footer={P.legalFooter}>
            <ListRow icon="shield" title={P.policy} showChevron onPress={() => void openLink(LEGAL_URLS.privacy)} />
            <ListRow icon="book-open" title={P.terms} showChevron onPress={() => void openLink(LEGAL_URLS.terms)} />
          </SettingsGroup>
        </View>
      </Screen>
    </>
  );
}

/**
 * About EverUs, laid out like Ulamin's About (owner's request, 2026-11-27): help and feedback, the legal pages and the
 * Facebook page, the company's other apps, then the version with a closing line. Everything that isn't a setting lives here
 * so the Settings home stays short.
 */
export function AboutScreen() {
  const A = US_STRINGS.about;
  const version = nativeApplicationVersion ? `${nativeApplicationVersion}${nativeBuildVersion ? ` (${nativeBuildVersion})` : ''}` : '—';
  // Hidden where the store has no EverUs listing yet (Android).
  const reviewUrl = storeReviewUrl();
  const external = <Icon name="external-link" size={18} color="textTertiary" />;
  return (
    <>
      <Stack.Screen options={{ title: A.title }} />
      <Screen>
        <View style={styles.page}>
          <SettingsGroup title={A.helpGroup}>
            <ListRow icon="mail" title={A.feedback} onPress={() => router.push('/us/feedback')} />
            {reviewUrl && <ListRow icon="star" title={A.rate} subtitle={A.rateHint} onPress={() => void openStoreReview(reviewUrl).catch(() => undefined)} />}
            <ListRow icon="party-popper" title={A.whatsNew} onPress={() => router.push('/whats-new')} />
            <ListRow icon="circle-help" title={A.support} showChevron onPress={() => void openLink(LEGAL_URLS.support)} />
          </SettingsGroup>

          <SettingsGroup title={A.communityGroup}>
            <ListRow icon="book-open" title={A.terms} trailing={external} showChevron={false} onPress={() => void openLink(LEGAL_URLS.terms)} />
            <ListRow icon="shield" title={A.privacy} trailing={external} showChevron={false} onPress={() => void openLink(LEGAL_URLS.privacy)} />
            <ListRow icon="thumbs-up" title={A.facebook} trailing={external} showChevron={false} onPress={() => void openLink(FACEBOOK_URL)} />
          </SettingsGroup>

          <OtherAppsGroup />

          <SettingsGroup footer={A.madeBy}>
            <ListRow icon="info" title={A.appName} trailing={<ThemedText type="secondary" themeColor="textSecondary" tabular selectable>{`${A.version} ${version}`}</ThemedText>} showChevron={false} />
          </SettingsGroup>
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  selector: {
    padding: Spacing.three,
  },
  page: {
    gap: Spacing.four,
  },
  card: {
    gap: Spacing.two,
  },
  block: {
    gap: Spacing.two,
  },
});
