import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { SettingsGroup } from '@/components/ui/settings-group';
import { TimeField } from '@/components/ui/time-field';
import { Toggle } from '@/components/ui/toggle';
import { ChipSelect } from '@/components/ui/chip-select';
import { Spacing } from '@/constants/theme';
import { useCouple } from '@/features/couple';
import { pushStatus } from '@/features/notify';
import { tapFeedback } from '@/lib/haptics';
import { notificationsAllowed } from '@/lib/notifications';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { headsUpDaysChanged, HEADS_UP_CHOICES, monthsaryRemindersChanged, pushPrefChanged, questionReminderChanged, selectHeadsUpDays, selectMonthsaryReminders, selectPushPrefs, selectQuestionReminder, type PushPrefKey } from '@/store/settings-slice';

import { US_STRINGS } from '../strings';

const N = US_STRINGS.notifications;

/** The daily question's default time when the nudge is first switched on (the spec: 8 PM). */
const DEFAULT_QUESTION_TIME = '20:00';
const PREF_KEYS: readonly PushPrefKey[] = ['answers', 'notes', 'pulse', 'memories', 'plans'];

/**
 * Reminders and alerts: the daily-question nudge and its time (`settings.questionReminder`; the Connect feature
 * schedules it) and which partner events may push (`settings.pushPrefs`). The phone's permission is asked when a
 * reminder is first switched on, and a refusal is said with Open Settings.
 */
export function NotificationsScreen() {
  const dispatch = useAppDispatch();
  const reminder = useAppSelector(selectQuestionReminder);
  const prefs = useAppSelector(selectPushPrefs);
  const headsUp = useAppSelector(selectHeadsUpDays);
  const monthsary = useAppSelector(selectMonthsaryReminders);
  const couple = useCouple();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  // Re-read with the permission (on open and on every return), so a fix in Settings shows here.
  const [status, setStatus] = useState<string | null>(pushStatus);

  // Checked on open and on every return (turned on in Settings meanwhile).
  useEffect(() => {
    const check = () => {
      setStatus(pushStatus());
      void notificationsAllowed(false).then(setAllowed, () => setAllowed(null));
    };
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, []);

  const ask = () => void notificationsAllowed(true).then(setAllowed, () => undefined);

  const setDaily = (on: boolean) => {
    tapFeedback();
    dispatch(questionReminderChanged(on ? (reminder ?? DEFAULT_QUESTION_TIME) : null));
    if (on) ask();
  };

  const wantsAny = reminder !== null || PREF_KEYS.some((key) => prefs[key]);

  return (
    <>
      <Stack.Screen options={{ title: N.title }} />
      <Screen>
        <View style={styles.page}>
          {allowed === false && wantsAny && (
            <Notice tone="warning">
              <View style={styles.notice}>
                <ThemedText type="secondary">{N.denied}</ThemedText>
                <Button title={N.openSettings} variant="secondary" size="small" icon="settings" onPress={() => void Linking.openSettings().catch(() => undefined)} />
              </View>
            </Notice>
          )}

          <SettingsGroup title={N.dailyGroup} footer={N.dailyFooter}>
            <ListRow icon="message-circle-heart" title={N.dailyToggle} trailing={<Toggle value={reminder !== null} onValueChange={setDaily} accessibilityLabel={N.dailyToggle} />} />
            {reminder !== null && (
              <View style={styles.time}>
                <TimeField label={N.dailyTime} placeholder={N.dailyTimePlaceholder} value={reminder} initialTime={DEFAULT_QUESTION_TIME} onChange={(value) => dispatch(questionReminderChanged(value))} />
              </View>
            )}
          </SettingsGroup>

          <SettingsGroup title={N.datesGroup} footer={N.datesFooter}>
            <View style={styles.time}>
              <ChipSelect<string>
                label={N.headsUp}
                wrap
                value={String(headsUp)}
                onChange={(value) => {
                  tapFeedback();
                  dispatch(headsUpDaysChanged(Number(value)));
                  if (allowed === false) ask();
                }}
                options={HEADS_UP_CHOICES.map((value) => ({ value: String(value), label: N.headsUpChoices[value] }))}
              />
            </View>
            <ListRow
              icon="calendar-heart"
              title={N.monthsary}
              trailing={<Toggle value={monthsary} accessibilityLabel={N.monthsary} onValueChange={(value) => { tapFeedback(); dispatch(monthsaryRemindersChanged(value)); }} />}
            />
          </SettingsGroup>

          <SettingsGroup title={N.partnerGroup} footer={couple.status === 'linked' ? N.partnerFooterLinked : N.partnerFooterSolo}>
            {couple.status === 'linked' && <ListRow title={N.phoneStatus} trailing={<ThemedText type="secondary">{N.phoneStatusValue[status ?? 'unknown'] ?? N.phoneStatusValue.unknown}</ThemedText>} />}
            {PREF_KEYS.map((key) => (
              <ListRow
                key={key}
                title={N.prefs[key]}
                trailing={
                  <Toggle
                    value={prefs[key]}
                    accessibilityLabel={N.prefs[key]}
                    onValueChange={(value) => {
                      tapFeedback();
                      dispatch(pushPrefChanged({ key, value }));
                      if (value && allowed === false) ask();
                    }}
                  />
                }
              />
            ))}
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
  notice: {
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  time: {
    padding: Spacing.three,
  },
});
