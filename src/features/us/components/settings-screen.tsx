import { nativeApplicationVersion } from 'expo-application';
import { router, Stack, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SettingsGroup } from '@/components/ui/settings-group';
import { Toggle } from '@/components/ui/toggle';
import { Spacing } from '@/constants/theme';
import { useWallpaperHeaderOptions } from '@/hooks/use-wallpaper-header-options';
import { showSampleArrivals } from '@/features/notes';
import { SettingsPlan } from '@/features/subscription';
import { formatTime } from '@/lib/calendar';
import { tapFeedback } from '@/lib/haptics';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { demoChanged, demoPlusChanged, onboardedChanged, selectAppearance, selectDemo, selectDemoPlus, selectJournalLock, selectQuestionReminder } from '@/store/settings-slice';

import { US_STRINGS } from '../strings';

const R = US_STRINGS.rows;
const G = US_STRINGS.groups;
const S = US_STRINGS.settings;

const go = (href: string) => () => {
  tapFeedback();
  router.push(href as Href);
};

/**
 * Settings (owner's request, 2026-11-22: a settings screen reached from a button on the Us tab): everything about how
 * the app behaves, kept apart from the Us tab, which is about the two of you. Appearance, notifications, the private
 * space's lock, subscription, privacy, your data and about, in calm grouped lists. The gear that opens it (on the Us
 * tab) is the glass control (owner, 2026-11-22: "the settings button only"); the groups stay solid.
 */
export function SettingsScreen() {
  const dispatch = useAppDispatch();
  const wallpaperHeader = useWallpaperHeaderOptions();
  const appearance = useAppSelector(selectAppearance);
  const questionReminder = useAppSelector(selectQuestionReminder);
  const journalLock = useAppSelector(selectJournalLock);
  const demo = useAppSelector(selectDemo);
  const demoPlus = useAppSelector(selectDemoPlus);
  // The app reopens on the other database at once (everything below remounts), so land on Home there.
  // Onboarding runs once; this runs it again (what was already answered is filled in, nothing is lost).
  const replayWelcome = () => {
    tapFeedback();
    dispatch(onboardedChanged(false));
    router.replace('/onboarding');
  };
  const setDemo = (on: boolean) => {
    tapFeedback();
    dispatch(demoChanged(on));
    router.replace('/');
  };

  const value = (text: string) => (
    <ThemedText type="secondary" themeColor="textSecondary" numberOfLines={1}>
      {text}
    </ThemedText>
  );

  return (
    <>
      <Stack.Screen options={{ title: S.title, ...wallpaperHeader }} />
      <Screen wallpaper>
        <View style={styles.page}>
          <SettingsPlan />

          <SettingsGroup title={G.appearance}>
            <ListRow icon="palette" title={R.appearance} trailing={value(R.appearanceValue[appearance])} onPress={go('/us/appearance')} />
          </SettingsGroup>

          <SettingsGroup title={G.notifications}>
            <ListRow
              icon="bell"
              title={R.notifications}
              subtitle={questionReminder ? `${US_STRINGS.notifications.dailyGroup} · ${formatTime(questionReminder)}` : S.notificationsOff}
              onPress={go('/us/notifications')}
            />
          </SettingsGroup>

          <SettingsGroup title={G.privateSpace}>
            <ListRow icon="lock" title={R.privateSpace} subtitle={journalLock ? S.lockOn : S.lockOff} onPress={go('/private')} />
          </SettingsGroup>

          <SettingsGroup title={G.privacy}>
            <ListRow icon="shield" title={R.privacy} onPress={go('/us/privacy')} />
          </SettingsGroup>

          <SettingsGroup title={G.data}>
            <ListRow icon="download" title={R.backup} onPress={go('/us/backup')} />
            <ListRow icon="trash-2" iconColor="danger" iconBackground="statusDangerSoft" title={R.delete} onPress={go('/us/delete')} />
          </SettingsGroup>

          {/* Development builds only (`__DEV__` is false in TestFlight and the stores; owner, 2026-11-24: demo data lives
              here). The group also shows while demo is on, so a phone that turned it on before the move can turn it off. */}
          {(__DEV__ || demo) && (
            <SettingsGroup title={S.devGroup} footer={demo ? S.demoOnFooter : S.devFooter}>
              <ListRow
                icon="sparkles"
                title={S.demo}
                subtitle={demo ? S.demoOn : S.demoOff}
                showChevron={false}
                trailing={<Toggle value={demo} onValueChange={setDemo} accessibilityLabel={S.demo} />}
              />
              {demo && (
                <ListRow
                  icon="lock-open"
                  title={S.demoPlus}
                  subtitle={demoPlus ? S.demoPlusOn : S.demoPlusOff}
                  showChevron={false}
                  trailing={<Toggle value={demoPlus} onValueChange={(on) => dispatch(demoPlusChanged(on))} accessibilityLabel={S.demoPlus} />}
                />
              )}
              {__DEV__ && (
                <>
                  <ListRow icon="mail" title={S.devLetter} onPress={() => showSampleArrivals('note')} />
                  <ListRow icon="mail-open" title={S.devLetters} onPress={() => showSampleArrivals('queue')} />
                  <ListRow icon="heart" title={S.devPulse} onPress={() => showSampleArrivals('pulse')} />
                  <ListRow icon="hand-heart" title={S.devReaction} onPress={() => showSampleArrivals('reaction')} />
                  <ListRow icon="rotate-ccw" title={S.replay} subtitle={S.replaySub} onPress={replayWelcome} />
                </>
              )}
            </SettingsGroup>
          )}

          <SettingsGroup title={G.about}>
            <ListRow icon="info" title={R.about} trailing={nativeApplicationVersion ? value(`${US_STRINGS.about.version} ${nativeApplicationVersion}`) : undefined} onPress={go('/us/about')} />
          </SettingsGroup>

        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: Spacing.four,
  },
});
