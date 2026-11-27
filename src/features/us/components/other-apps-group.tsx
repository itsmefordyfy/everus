import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { SettingsGroup } from '@/components/ui/settings-group';
import { Radius } from '@/constants/theme';
import { tapFeedback } from '@/lib/haptics';
import { openLink } from '@/lib/open-link';

import { US_STRINGS } from '../strings';

const S = US_STRINGS.otherApps;

/** The company's other apps, with their official icons (144 px WebP copies of their icon.png) and their sites (fordytech-marketing). */
const OTHER_APPS = [
  { key: 'pawfetti', name: 'Pawfetti', icon: require('@/assets/images/other-apps/pawfetti.webp'), url: 'https://pawfetti.fordytechsolutions.com' },
  { key: 'carmind', name: 'CarMind', icon: require('@/assets/images/other-apps/carmind.webp'), url: 'https://carmind.fordytechsolutions.com' },
  { key: 'ulamin', name: 'Ulamin', icon: require('@/assets/images/other-apps/ulamin.webp'), url: 'https://ulamin.fordytechsolutions.com' },
  { key: 'bubblie', name: 'Bubblie', icon: require('@/assets/images/other-apps/bubblie.webp'), url: 'https://bubblie.fordytechsolutions.com' },
  { key: 'talino', name: 'Talino', icon: require('@/assets/images/other-apps/talino.webp'), url: 'https://talino.fordytechsolutions.com' },
] as const;

/** Each row opens that app's page on the marketing website in the in-app browser. Nothing here touches EverUs Pro. */
export function OtherAppsGroup() {
  return (
    <SettingsGroup title={S.title}>
      {OTHER_APPS.map((app) => (
        <ListRow
          key={app.key}
          title={app.name}
          subtitle={S.descriptions[app.key]}
          leading={<Image source={app.icon} style={styles.appIcon} accessibilityIgnoresInvertColors contentFit="cover" />}
          trailing={<Icon name="external-link" size={18} color="textTertiary" />}
          showChevron={false}
          accessibilityLabel={`${app.name}, ${S.descriptions[app.key]} ${S.openWebsite}`}
          onPress={() => {
            tapFeedback();
            void openLink(app.url);
          }}
        />
      ))}
    </SettingsGroup>
  );
}

const styles = StyleSheet.create({
  // An app icon's own rounded square, at a list row's icon size.
  appIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.medium - 2,
    borderCurve: 'continuous',
  },
});
