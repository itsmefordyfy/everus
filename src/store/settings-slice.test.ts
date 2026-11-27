import { describe, expect, test } from '@jest/globals';

import {
  accentChanged,
  appearanceChanged,
  cloudBackupChanged,
  cloudBackupPrivateChanged,
  wallpaperChanged,
  whatsNewSeen,
  demoChanged,
  demoPlusChanged,
  hydrateSettingsState,
  initialSettingsState,
  journalLockChanged,
  onboardedChanged,
  pushPrefChanged,
  questionReminderChanged,
  settingsSlice,
} from './settings-slice';

const reduce = settingsSlice.reducer;

describe('settings slice', () => {
  test('defaults', () => {
    expect(initialSettingsState).toEqual({
      accent: 'rose',
      appearance: 'system',
      onboarded: false,
      questionReminder: null,
      pushPrefs: { answers: true, notes: true, pulse: true, memories: true, plans: true },
      headsUpDays: 3,
      monthsaryReminders: true,
      journalLock: false,
      demo: false,
      demoPlus: false,
      cloudBackup: true,
      cloudBackupPrivate: false,
      wallpaper: false,
      notesSeen: null,
    });
  });

  test('reducers', () => {
    let state = reduce(initialSettingsState, accentChanged('ocean'));
    state = reduce(state, appearanceChanged('dark'));
    state = reduce(state, onboardedChanged(true));
    state = reduce(state, questionReminderChanged('20:00'));
    state = reduce(state, pushPrefChanged({ key: 'pulse', value: false }));
    state = reduce(state, journalLockChanged(true));
    state = reduce(state, demoChanged(true));
    state = reduce(state, demoPlusChanged(true));
    state = reduce(state, cloudBackupChanged(false));
    state = reduce(state, cloudBackupPrivateChanged(true));
    state = reduce(state, wallpaperChanged(true));
    expect(state).toEqual({
      accent: 'ocean',
      appearance: 'dark',
      onboarded: true,
      questionReminder: '20:00',
      pushPrefs: { answers: true, notes: true, pulse: false, memories: true, plans: true },
      headsUpDays: 3,
      monthsaryReminders: true,
      journalLock: true,
      demo: true,
      demoPlus: true,
      cloudBackup: false,
      cloudBackupPrivate: true,
      wallpaper: true,
      notesSeen: null,
    });
  });

  test('a reminder time that is not HH:mm is ignored', () => {
    expect(reduce(initialSettingsState, questionReminderChanged('8pm')).questionReminder).toBeNull();
    expect(reduce({ ...initialSettingsState, questionReminder: '20:00' }, questionReminderChanged(null)).questionReminder).toBeNull();
  });

  test('hydrate keeps valid saved values and fills the rest with defaults', () => {
    expect(hydrateSettingsState({ accent: 'sage', onboarded: true, pushPrefs: { notes: false } as never })).toEqual({
      ...initialSettingsState,
      accent: 'sage',
      onboarded: true,
      pushPrefs: { ...initialSettingsState.pushPrefs, notes: false },
    });
  });

  test('a saved setting from the removed usage-data switch is ignored', () => {
    expect(hydrateSettingsState({ analytics: true } as never)).toEqual(initialSettingsState);
    expect(hydrateSettingsState({ analytics: false, accent: 'sage' } as never)).toEqual({ ...initialSettingsState, accent: 'sage' });
    expect('analytics' in hydrateSettingsState({ analytics: true } as never)).toBe(false);
  });

  test('the release notes seen are kept as a version string and dropped otherwise', () => {
    expect(reduce(initialSettingsState, whatsNewSeen('1.2')).notesSeen).toBe('1.2');
    expect(hydrateSettingsState({ notesSeen: '1.2' }).notesSeen).toBe('1.2');
    expect(hydrateSettingsState({ notesSeen: 5 as never }).notesSeen).toBeNull();
  });

  test('hydrate drops values that are not allowed', () => {
    expect(hydrateSettingsState({ accent: 'neon' as never, appearance: 'dim' as never, questionReminder: '25:99', journalLock: 'yes' as never, demo: 'on' as never, cloudBackup: 'yes' as never, cloudBackupPrivate: 1 as never, wallpaper: 'no' as never, analytics: 'yes' } as never)).toEqual(initialSettingsState);
    expect(hydrateSettingsState(null)).toEqual(initialSettingsState);
  });
});
