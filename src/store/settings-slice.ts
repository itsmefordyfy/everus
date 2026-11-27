import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type AccentName = 'rose' | 'lavender' | 'ocean' | 'sunset' | 'sage';
export const ACCENT_NAMES: readonly AccentName[] = ['rose', 'lavender', 'ocean', 'sunset', 'sage'];

export type Appearance = 'system' | 'light' | 'dark';
export const APPEARANCES: readonly Appearance[] = ['system', 'light', 'dark'];

/** Partner events that can push to this phone, each switchable. */
export type PushPrefs = { answers: boolean; notes: boolean; pulse: boolean; memories: boolean; plans: boolean };
export type PushPrefKey = keyof PushPrefs;

export type SettingsState = {
  accent: AccentName;
  appearance: Appearance;
  onboarded: boolean;
  /** Daily-question nudge, local `HH:mm`; null until the owner picks a time. */
  questionReminder: string | null;
  pushPrefs: PushPrefs;
  /** Days of warning before an anniversary, a birthday or a milestone without its own reminder; 0 is the day only (owner, 2026-11-23: 3 by default, customizable). */
  headsUpDays: number;
  /** A reminder on each monthly return of the story's start date (the monthsary). */
  monthsaryReminders: boolean;
  /** Face ID / passcode before the private space opens. */
  journalLock: boolean;
  /**
   * Demo data (owner's request, 2026-11-22): the app opens a separate database holding a sample couple, so the
   * owner's own data is never touched and is back when it's off. Nothing syncs, pushes or schedules in demo.
   */
  demo: boolean;
  /**
   * Demo data counts as Plus (owner's request, 2026-11-25: "the color theme still not in pro, put a padlock"): off by default, so
   * the sample couple sees the same locks and paywalls as a Free couple; turned on, every Plus screen can be explored.
   */
  demoPlus: boolean;
  /**
   * Automatic backup to the phone's cloud (iCloud on iPhone), free for everyone and on by default (owner's request,
   * 2026-11-23). Switched off, nothing is uploaded.
   */
  cloudBackup: boolean;
  /**
   * Whether that backup also carries the private journal, mood and the talks with Evy (default off: the private space
   * stays on this phone unless the owner chooses otherwise).
   */
  cloudBackupPrivate: boolean;
  /** The picture behind each tab (owner, 2026-11-24: "add option no wallpaper for theme"); off (the default) keeps only the theme's soft tint. */
  wallpaper: boolean;
  /** The version whose release notes were last shown (or skipped on a fresh install); null until then (owner's request, 2026-11-27). */
  notesSeen: string | null;
};

export const initialSettingsState: SettingsState = {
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
};

export const HEADS_UP_CHOICES = [0, 1, 2, 3, 5, 7, 14] as const;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function isTime(value: unknown): value is string {
  return typeof value === 'string' && TIME.test(value);
}

/** Saved settings checked field by field: an unknown or broken value falls back to its default. */
export function hydrateSettingsState(saved: Partial<SettingsState> | null | undefined): SettingsState {
  const s: Partial<Record<keyof SettingsState, unknown>> = saved ?? {};
  const prefs: Partial<Record<PushPrefKey, unknown>> = typeof s.pushPrefs === 'object' && s.pushPrefs !== null ? s.pushPrefs : {};
  const pushPrefs = { ...initialSettingsState.pushPrefs };
  for (const key of Object.keys(pushPrefs) as PushPrefKey[]) {
    if (typeof prefs[key] === 'boolean') pushPrefs[key] = prefs[key];
  }
  return {
    accent: ACCENT_NAMES.includes(s.accent as AccentName) ? (s.accent as AccentName) : initialSettingsState.accent,
    appearance: APPEARANCES.includes(s.appearance as Appearance) ? (s.appearance as Appearance) : initialSettingsState.appearance,
    onboarded: typeof s.onboarded === 'boolean' ? s.onboarded : initialSettingsState.onboarded,
    questionReminder: isTime(s.questionReminder) ? s.questionReminder : null,
    pushPrefs,
    headsUpDays: (HEADS_UP_CHOICES as readonly unknown[]).includes(s.headsUpDays) ? (s.headsUpDays as number) : initialSettingsState.headsUpDays,
    monthsaryReminders: typeof s.monthsaryReminders === 'boolean' ? s.monthsaryReminders : initialSettingsState.monthsaryReminders,
    journalLock: typeof s.journalLock === 'boolean' ? s.journalLock : initialSettingsState.journalLock,
    demo: typeof s.demo === 'boolean' ? s.demo : initialSettingsState.demo,
    demoPlus: typeof s.demoPlus === 'boolean' ? s.demoPlus : initialSettingsState.demoPlus,
    cloudBackup: typeof s.cloudBackup === 'boolean' ? s.cloudBackup : initialSettingsState.cloudBackup,
    cloudBackupPrivate: typeof s.cloudBackupPrivate === 'boolean' ? s.cloudBackupPrivate : initialSettingsState.cloudBackupPrivate,
    wallpaper: typeof s.wallpaper === 'boolean' ? s.wallpaper : initialSettingsState.wallpaper,
    notesSeen: typeof s.notesSeen === 'string' && s.notesSeen !== '' ? s.notesSeen : null,
  };
}

export const settingsSlice = createSlice({
  name: 'settings',
  initialState: initialSettingsState,
  reducers: {
    accentChanged(state, action: PayloadAction<AccentName>) {
      if (ACCENT_NAMES.includes(action.payload)) state.accent = action.payload;
    },
    appearanceChanged(state, action: PayloadAction<Appearance>) {
      if (APPEARANCES.includes(action.payload)) state.appearance = action.payload;
    },
    onboardedChanged(state, action: PayloadAction<boolean>) {
      state.onboarded = action.payload;
    },
    questionReminderChanged(state, action: PayloadAction<string | null>) {
      if (action.payload === null || isTime(action.payload)) state.questionReminder = action.payload;
    },
    pushPrefChanged(state, action: PayloadAction<{ key: PushPrefKey; value: boolean }>) {
      state.pushPrefs[action.payload.key] = action.payload.value;
    },
    headsUpDaysChanged(state, action: PayloadAction<number>) {
      if ((HEADS_UP_CHOICES as readonly number[]).includes(action.payload)) state.headsUpDays = action.payload;
    },
    monthsaryRemindersChanged(state, action: PayloadAction<boolean>) {
      state.monthsaryReminders = action.payload;
    },
    journalLockChanged(state, action: PayloadAction<boolean>) {
      state.journalLock = action.payload;
    },
    demoChanged(state, action: PayloadAction<boolean>) {
      state.demo = action.payload;
    },
    demoPlusChanged(state, action: PayloadAction<boolean>) {
      state.demoPlus = action.payload;
    },
    cloudBackupChanged(state, action: PayloadAction<boolean>) {
      state.cloudBackup = action.payload;
    },
    cloudBackupPrivateChanged(state, action: PayloadAction<boolean>) {
      state.cloudBackupPrivate = action.payload;
    },
    wallpaperChanged(state, action: PayloadAction<boolean>) {
      state.wallpaper = action.payload;
    },
    whatsNewSeen(state, action: PayloadAction<string>) {
      state.notesSeen = action.payload;
    },
  },
});

export const { accentChanged, appearanceChanged, onboardedChanged, questionReminderChanged, pushPrefChanged, headsUpDaysChanged, monthsaryRemindersChanged, journalLockChanged, demoChanged, demoPlusChanged, cloudBackupChanged, cloudBackupPrivateChanged, wallpaperChanged, whatsNewSeen } = settingsSlice.actions;

type WithSettings = { settings: SettingsState };
export const selectSettings = (state: WithSettings) => state.settings;
export const selectAccent = (state: WithSettings) => state.settings.accent;
export const selectAppearance = (state: WithSettings) => state.settings.appearance;
export const selectOnboarded = (state: WithSettings) => state.settings.onboarded;
export const selectQuestionReminder = (state: WithSettings) => state.settings.questionReminder;
export const selectPushPrefs = (state: WithSettings) => state.settings.pushPrefs;
export const selectHeadsUpDays = (state: WithSettings) => state.settings.headsUpDays;
export const selectMonthsaryReminders = (state: WithSettings) => state.settings.monthsaryReminders;
export const selectJournalLock = (state: WithSettings) => state.settings.journalLock;
export const selectDemo = (state: WithSettings) => state.settings.demo;
/** Demo data with its Plus switch on (Settings → Developer). */
export const selectDemoPlus = (state: WithSettings) => state.settings.demoPlus;
export const selectCloudBackup = (state: WithSettings) => state.settings.cloudBackup;
export const selectCloudBackupPrivate = (state: WithSettings) => state.settings.cloudBackupPrivate;
export const selectWallpaper = (state: WithSettings) => state.settings.wallpaper;
export const selectNotesSeen = (state: WithSettings) => state.settings.notesSeen;
