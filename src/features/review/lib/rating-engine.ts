/**
 * Shared rating-prompt rules, copied verbatim into each app as `src/features/review/lib/rating-engine.ts`
 * (pure: no React, no native modules, no app imports, so it can be unit tested with node). Changing a rule here
 * means changing it in every app: see docs/RATING.md in the mobile-app-playbook.
 *
 * It decides WHEN an app may ask the person how they like it. It never shows anything and never calls a store:
 * the app's own prompt component and its store-review wrapper do that, and only after `evaluateRating` says ok.
 */

/** A calendar day, "2026-11-25". */
export type ISODate = string;

/** Every number is a default the app (or one day a remote setting) may override with `resolveRatingConfig`. */
export type RatingConfig = {
  /** Sessions the app has been used in, the current one included. 2 = never in the first session. */
  minSessions: number;
  /** Different days the app was opened. */
  minActiveDays: number;
  /** Days since the app was first opened. */
  minDaysSinceFirstOpen: number;
  /** Counted accomplishments before the first ask. A strong milestone satisfies this on its own. */
  minAccomplishments: number;
  /** Days between any two prompts, whatever the answer. */
  minDaysBetweenPrompts: number;
  /** Days to wait after the prompt was closed without an answer (backdrop tap, back button). */
  afterDismissDays: number;
  /** Days to wait after "Not now". */
  afterNotNowDays: number;
  /** Days to wait after "It's okay" or "Not really" (they were heard; don't ask again soon). */
  afterFeedbackDays: number;
  /** Days to wait after "Yes, I love it" (the store was asked). null = never ask again. */
  afterPositiveDays: number | null;
  /** After "Yes", also wait for a new app version. */
  requireNewVersionAfterPositive: boolean;
  /** Reported errors inside this many days... */
  errorWindowDays: number;
  /** ...at this count or more mean the person is having a bad time: no ask. */
  maxRecentErrors: number;
  /** Away at least this long (ms) and the next foreground is a new session. */
  sessionGapMs: number;
  /** A prompt that was due but waited for a calm screen is dropped after this long (ms). */
  pendingTtlMs: number;
  /** A calm screen must have been showing this long (ms) before the prompt appears. */
  settleDelayMs: number;
};

export const DEFAULT_RATING_CONFIG: RatingConfig = {
  minSessions: 2,
  minActiveDays: 2,
  minDaysSinceFirstOpen: 2,
  minAccomplishments: 2,
  minDaysBetweenPrompts: 30,
  afterDismissDays: 60,
  afterNotNowDays: 30,
  afterFeedbackDays: 90,
  afterPositiveDays: 365,
  requireNewVersionAfterPositive: true,
  errorWindowDays: 7,
  maxRecentErrors: 3,
  sessionGapMs: 30 * 60 * 1000,
  pendingTtlMs: 10 * 60 * 1000,
  settleDelayMs: 1500,
};

/** Overrides are checked: a malformed one (NaN, negative, wrong type) is ignored, so a bad setting can't break the rules. */
export function resolveRatingConfig(overrides?: Partial<Record<keyof RatingConfig, unknown>>): RatingConfig {
  const config: RatingConfig = { ...DEFAULT_RATING_CONFIG };
  if (!overrides) return config;
  for (const key of Object.keys(DEFAULT_RATING_CONFIG) as (keyof RatingConfig)[]) {
    const value = overrides[key];
    const current = DEFAULT_RATING_CONFIG[key];
    if (typeof current === 'boolean') {
      if (typeof value === 'boolean') (config[key] as boolean) = value;
    } else if (current === null || typeof current === 'number') {
      const allowsNull = key === 'afterPositiveDays';
      if (value === null && allowsNull) (config[key] as number | null) = null;
      else if (typeof value === 'number' && Number.isFinite(value) && value >= 0) (config[key] as number | null) = value;
    }
  }
  return config;
}

/** How the person answered, or didn't. */
export type RatingOutcome =
  /** "Yes, I love it": the store's own sheet is asked for (it may still not show). */
  | 'positive'
  /** "It's okay". */
  | 'neutral'
  /** "Not really". */
  | 'negative'
  /** "Not now". */
  | 'later'
  /** Closed without answering. */
  | 'dismissed';

/** What the rules need to remember, kept on the phone (the app persists it). Never holds anything the person typed. */
export type RatingState = {
  firstSeenOn: ISODate | null;
  lastActiveOn: ISODate | null;
  /** Epoch ms of the last foreground, for telling sessions apart. */
  lastActiveAt: number | null;
  activeDays: number;
  sessions: number;
  /** Counted accomplishments, all names together. */
  accomplishments: number;
  /** How many of them were strong milestones. */
  strongMilestones: number;
  /** Counted per accomplishment name (for analytics and the app's own rules). */
  milestones: Record<string, number>;
  /** Recent accomplishment keys, so the same saved record is never counted twice. */
  seenKeys: string[];
  /** The days reported errors happened (newest last, capped). */
  errorDays: ISODate[];
  lastPromptOn: ISODate | null;
  lastOutcome: RatingOutcome | null;
  /** When "Yes" was last answered, and in which version. */
  positiveOn: ISODate | null;
  positiveVersion: string | null;
  /** How many prompts were shown in all. */
  promptsShown: number;
};

export const initialRatingState: RatingState = {
  firstSeenOn: null,
  lastActiveOn: null,
  lastActiveAt: null,
  activeDays: 0,
  sessions: 0,
  accomplishments: 0,
  strongMilestones: 0,
  milestones: {},
  seenKeys: [],
  errorDays: [],
  lastPromptOn: null,
  lastOutcome: null,
  positiveOn: null,
  positiveVersion: null,
  promptsShown: 0,
};

const MAX_KEYS = 60;
const MAX_ERROR_DAYS = 20;
const MAX_MILESTONE_NAMES = 60;

const DAY_MS = 24 * 60 * 60 * 1000;

const isDay = (value: unknown): value is ISODate => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const count = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0);
const OUTCOMES: readonly RatingOutcome[] = ['positive', 'neutral', 'negative', 'later', 'dismissed'];

/** Whole days from one ISO day to a later one (negative when it is earlier). */
export function daysBetween(from: ISODate, to: ISODate): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}

/**
 * A saved state, checked: anything malformed starts over as on a fresh install. Also reads the first version of the
 * store-rating ask (`goodMoments`, `askedOn`, `askedVersion`): a person who was already asked counts as having
 * answered "Yes" that day, and a person who has used the app counts as past their first session.
 */
export function hydrateRatingState(stored: unknown): RatingState {
  const s = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<string, unknown>;
  const firstSeenOn = isDay(s.firstSeenOn) ? s.firstSeenOn : null;
  const activeDays = count(s.activeDays);

  const milestones: Record<string, number> = {};
  if (typeof s.milestones === 'object' && s.milestones !== null) {
    for (const [name, value] of Object.entries(s.milestones as Record<string, unknown>).slice(0, MAX_MILESTONE_NAMES)) {
      if (count(value) > 0) milestones[name] = count(value);
    }
  }

  const askedOn = isDay(s.askedOn) ? s.askedOn : null;
  const lastOutcome = OUTCOMES.includes(s.lastOutcome as RatingOutcome) ? (s.lastOutcome as RatingOutcome) : null;
  const positiveOn = isDay(s.positiveOn) ? s.positiveOn : askedOn;
  const lastPromptOn = isDay(s.lastPromptOn) ? s.lastPromptOn : askedOn;

  return {
    firstSeenOn,
    lastActiveOn: isDay(s.lastActiveOn) ? s.lastActiveOn : null,
    lastActiveAt: typeof s.lastActiveAt === 'number' && Number.isFinite(s.lastActiveAt) ? s.lastActiveAt : null,
    activeDays,
    // Someone who has used the app before this field existed is not in their first session.
    sessions: 'sessions' in s ? count(s.sessions) : firstSeenOn ? Math.max(activeDays, 1) : 0,
    accomplishments: 'accomplishments' in s ? count(s.accomplishments) : count(s.goodMoments),
    strongMilestones: count(s.strongMilestones),
    milestones,
    seenKeys: Array.isArray(s.seenKeys) ? s.seenKeys.filter((k): k is string => typeof k === 'string').slice(-MAX_KEYS) : [],
    errorDays: Array.isArray(s.errorDays) ? s.errorDays.filter(isDay).slice(-MAX_ERROR_DAYS) : [],
    lastPromptOn,
    lastOutcome: lastOutcome ?? (askedOn ? 'positive' : null),
    positiveOn,
    positiveVersion: typeof s.positiveVersion === 'string' ? s.positiveVersion : typeof s.askedVersion === 'string' ? s.askedVersion : null,
    promptsShown: 'promptsShown' in s ? count(s.promptsShown) : askedOn ? 1 : 0,
  };
}

/** The app came to the front. A new day and a new session (away long enough) are counted. */
export function recordForeground(state: RatingState, today: ISODate, now: number, config: RatingConfig = DEFAULT_RATING_CONFIG): RatingState {
  const newDay = state.lastActiveOn !== today;
  const newSession = state.lastActiveAt === null || now - state.lastActiveAt >= config.sessionGapMs || now < state.lastActiveAt;
  return {
    ...state,
    firstSeenOn: state.firstSeenOn ?? today,
    lastActiveOn: today,
    lastActiveAt: now,
    activeDays: newDay ? state.activeDays + 1 : state.activeDays,
    sessions: newSession ? state.sessions + 1 : state.sessions,
  };
}

/** Something the person finished that the app genuinely helped with. */
export type Accomplishment = {
  /** Stable snake_case name ("service_logged"); it is also the analytics `milestone_name`. */
  name: string;
  /** A milestone strong enough to justify asking before `minAccomplishments` is reached. */
  strong?: boolean;
  /** The saved record's id: the same key is counted once, so a retry or a double tap adds nothing. */
  key?: string;
};

export function recordAccomplishment(state: RatingState, accomplishment: Accomplishment): { state: RatingState; counted: boolean } {
  const dedupeKey = accomplishment.key ? `${accomplishment.name}:${accomplishment.key}` : null;
  if (dedupeKey && state.seenKeys.includes(dedupeKey)) return { state, counted: false };
  const known = accomplishment.name in state.milestones;
  return {
    counted: true,
    state: {
      ...state,
      accomplishments: state.accomplishments + 1,
      strongMilestones: state.strongMilestones + (accomplishment.strong ? 1 : 0),
      milestones:
        known || Object.keys(state.milestones).length < MAX_MILESTONE_NAMES
          ? { ...state.milestones, [accomplishment.name]: (state.milestones[accomplishment.name] ?? 0) + 1 }
          : state.milestones,
      seenKeys: dedupeKey ? [...state.seenKeys, dedupeKey].slice(-MAX_KEYS) : state.seenKeys,
    },
  };
}

/** A caught error was reported: too many in a week and the app stops asking. */
export function recordError(state: RatingState, today: ISODate): RatingState {
  return { ...state, errorDays: [...state.errorDays, today].slice(-MAX_ERROR_DAYS) };
}

export function recentErrorCount(state: RatingState, today: ISODate, config: RatingConfig = DEFAULT_RATING_CONFIG): number {
  return state.errorDays.filter((day) => {
    const age = daysBetween(day, today);
    return age >= 0 && age < config.errorWindowDays;
  }).length;
}

/** The prompt was shown (its answer is recorded separately). */
export function recordPromptShown(state: RatingState, today: ISODate): RatingState {
  return { ...state, lastPromptOn: today, promptsShown: state.promptsShown + 1 };
}

/** Days after the last prompt before another may show, for how it ended (at least `minDaysBetweenPrompts`). */
export function cooldownDays(outcome: RatingOutcome, config: RatingConfig = DEFAULT_RATING_CONFIG): number | null {
  switch (outcome) {
    case 'positive':
      return config.afterPositiveDays === null ? null : Math.max(config.afterPositiveDays, config.minDaysBetweenPrompts);
    case 'neutral':
    case 'negative':
      return Math.max(config.afterFeedbackDays, config.minDaysBetweenPrompts);
    case 'later':
      return Math.max(config.afterNotNowDays, config.minDaysBetweenPrompts);
    case 'dismissed':
      return Math.max(config.afterDismissDays, config.minDaysBetweenPrompts);
  }
}

/** The person answered (or closed the prompt). `positive` also remembers the version the store was asked in. */
export function recordOutcome(state: RatingState, outcome: RatingOutcome, today: ISODate, version: string): RatingState {
  return {
    ...state,
    lastPromptOn: today,
    lastOutcome: outcome,
    ...(outcome === 'positive' && { positiveOn: today, positiveVersion: version }),
  };
}

export type RatingBlock =
  | 'demo'
  | 'first_session'
  | 'too_new'
  | 'not_enough_value'
  | 'already_positive'
  | 'same_version'
  | 'cooldown'
  | 'recent_errors';

export type RatingContext = {
  today: ISODate;
  /** The app version ("1.9.0"), not the build number. */
  version: string;
  /** Demo or sample data isn't the person's own: nothing there counts or asks. */
  demo: boolean;
};

export type RatingDecision = { ok: true } | { ok: false; reason: RatingBlock };

/** Whether the app may ask now. Screen-level questions (is something critical open?) are the app's, asked after this. */
export function evaluateRating(state: RatingState, { today, version, demo }: RatingContext, config: RatingConfig = DEFAULT_RATING_CONFIG): RatingDecision {
  if (demo) return { ok: false, reason: 'demo' };
  if (state.firstSeenOn === null || state.sessions < config.minSessions) return { ok: false, reason: 'first_session' };
  if (state.activeDays < config.minActiveDays || daysBetween(state.firstSeenOn, today) < config.minDaysSinceFirstOpen) {
    return { ok: false, reason: 'too_new' };
  }
  if (state.accomplishments < config.minAccomplishments && state.strongMilestones === 0) return { ok: false, reason: 'not_enough_value' };
  if (recentErrorCount(state, today, config) >= config.maxRecentErrors) return { ok: false, reason: 'recent_errors' };

  if (state.positiveOn !== null) {
    if (config.afterPositiveDays === null) return { ok: false, reason: 'already_positive' };
    if (daysBetween(state.positiveOn, today) < config.afterPositiveDays) return { ok: false, reason: 'already_positive' };
    if (config.requireNewVersionAfterPositive && state.positiveVersion === version) return { ok: false, reason: 'same_version' };
  }

  if (state.lastPromptOn !== null) {
    const wait = state.lastOutcome ? cooldownDays(state.lastOutcome, config) : config.minDaysBetweenPrompts;
    // A positive answer is governed above; here null means "never".
    if (wait === null) return { ok: false, reason: 'already_positive' };
    const needed = state.lastOutcome === 'positive' ? config.minDaysBetweenPrompts : wait;
    if (daysBetween(state.lastPromptOn, today) < needed) return { ok: false, reason: 'cooldown' };
  }
  return { ok: true };
}
