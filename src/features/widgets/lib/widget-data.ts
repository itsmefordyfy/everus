import { HeroInk, PhotoScrim, themeColors, type AccentName } from '@/constants/theme';
import { addDays, daysBetween, localDay, nextAnniversary, togetherParts } from '@/lib/dates';
import { HEART_FRESH_MS, heartWaiting } from '@/lib/heart';
import { nextVisitFrom, type VisitDays } from '@/lib/next-visit';

import { widgetStrings as s } from '../strings';

/**
 * What the widgets show, built on the phone from the local database (no network) and handed to the widget
 * process as plain props. Pure: the reader (`api/widget-source.ts`) gathers the source, this turns it into a
 * week of timeline entries, one per day, so the count, the countdown and the question change at midnight
 * without the app running.
 *
 * Widget data is saved in the App Group's UserDefaults (iOS) or SharedPreferences (Android), which can't hold
 * null: absent values are left out, never written as null.
 */

export type WidgetView = 'days' | 'anniversary' | 'photo' | 'question' | 'lamp' | 'plan' | 'notes' | 'actions' | 'visit';

/** The widget kinds and their names in app.json (`expo-widgets` → `widgets[].name`). */
export const WIDGET_NAMES: Record<WidgetView, string> = {
  days: 'EverUsDays',
  anniversary: 'EverUsAnniversary',
  photo: 'EverUsPhoto',
  question: 'EverUsQuestion',
  lamp: 'EverUsLamp',
  plan: 'EverUsPlan',
  notes: 'EverUsNotes',
  actions: 'EverUsActions',
  visit: 'EverUsVisit',
};

export type WidgetColors = { background: string; surface: string; text: string; textSecondary: string; primary: string; primarySoft: string; onPrimary: string };

export type WidgetLinks = { home: string; story: string; question: string; milestones: string; lamp: string; plans: string; notes: string; newNote: string; newMemory: string; visit: string };

export type WidgetText = {
  brand: string;
  countLabel: string;
  anniversaryLabel: string;
  questionLabel: string;
  questionEmpty: string;
  emptyTitle: string;
  emptyHint: string;
  photoHint: string;
  sampleNames: string;
  /** Shown instead of a widget the plan doesn't include (Plus): opens the app. */
  lockedTitle: string;
  lockedHint: string;
  lampLabel: string;
  planLabel: string;
  planEmpty: string;
  notesLabel: string;
  /** Quick actions: the four tiles' words. */
  actionHeart: string;
  actionNote: string;
  actionQuestion: string;
  actionMemory: string;
  /** Next visit (Long distance, EverUs Pro): the label and the line shown when no visit is set. */
  visitLabel: string;
  visitEmpty: string;
};

export type EverUsWidgetProps = {
  /** Which widget this entry is for; every widget shares one layout. */
  view?: WidgetView;
  /** Whether the start date is set (otherwise each widget invites the owner to add it). */
  ready?: boolean;
  /** Views this plan doesn't include. */
  locked?: WidgetView[];
  count?: string;
  countLabel?: string;
  /** "Alex & Sam". */
  names?: string;
  /** "Since Feb 14, 2021". */
  since?: string;
  /** "3 years · 2 months · 5 days". */
  parts?: string;
  inlineCount?: string;
  annivCount?: string;
  annivUnit?: string;
  annivTitle?: string;
  annivDate?: string;
  annivInline?: string;
  annivToday?: boolean;
  question?: string;
  /** Heart lamp: whether a heart from the partner is waiting (the lamp glows), and its two lines. */
  lampWaiting?: boolean;
  lampTitle?: string;
  lampHint?: string;
  /** Next plan: the plan, the days to it ("2" / "Today"), the unit and its date; `planEmpty` when nothing is planned. */
  planTitle?: string;
  planCount?: string;
  planUnit?: string;
  planDate?: string;
  planEmpty?: string;
  /** Love notes: how many unread, and two lines about them. */
  notesCount?: string;
  notesTitle?: string;
  notesHint?: string;
  /** Next visit: the days to it ("12" / "Today!"), the unit, the day, where (Home Screen only) and the Lock Screen line; `visitEmpty` when none is set. */
  visitCount?: string;
  visitUnit?: string;
  visitDate?: string;
  visitTitle?: string;
  visitInline?: string;
  visitToday?: boolean;
  visitEmpty?: string;
  photo?: string;
  palettes?: { light: WidgetColors; dark: WidgetColors };
  /** Fixed light ink and the scrim under it, for words over the cover photo (the same in both schemes). */
  ink?: { text: string; muted: string; scrim: string[] };
  text?: WidgetText;
  urls?: WidgetLinks;
};

export type WidgetSource = {
  startDate: string | null;
  myName: string | null;
  partnerName: string | null;
  coupleTitle: string | null;
  /** A file URI the widget can read (copied into the shared folder), or null. */
  photo: string | null;
  /** Today's question for each day of the coming week (`YYYY-MM-DD` → text); missing days show the empty line. */
  questions: Record<string, string>;
  /** The plans still to come that are marked planned, with their local day, earliest first (the widget picks the first not yet passed). */
  plans: { title: string; day: string }[];
  /** Love notes addressed to me that this phone hasn't read. */
  unreadNotes: number;
  /** The partner's latest heart (a pulse): its note id and when it arrived (ms), and the id of the last one the lamp already played. */
  heart: { id: string; at: number } | null;
  heartFelt: string | null;
  /**
   * Long distance (EverUs Pro): the date set on Long distance, its note, and the planner's visits with their route, so each day's
   * entry counts down to the right one (`nextVisitFrom`). Empty while "We're apart" is off.
   */
  visits: { free: string | null; freeNote: string | null; plans: (VisitDays & { route: string | null })[] };
};

export type WidgetTimelineEntry = { date: Date; day: string; props: EverUsWidgetProps };

export type WidgetBuildOptions = {
  accent: AccentName;
  /** Plus includes every widget; Free keeps the basic one (Days together). */
  plus: boolean;
  /** How many daily entries (WidgetKit asks again before they run out). */
  days?: number;
};

export const WIDGET_LINKS: WidgetLinks = {
  home: 'everus:///',
  story: 'everus:///story',
  question: 'everus:///connect/question',
  milestones: 'everus:///milestones',
  lamp: 'everus:///lamp',
  plans: 'everus:///plans',
  notes: 'everus:///notes',
  newNote: 'everus:///notes/new',
  newMemory: 'everus:///memory/new',
  visit: 'everus:///us/visits',
};

/** Free's basic widget; the rest are Plus (spec "Plans and pricing": "basic widget" vs "all themes and widgets"). */
export const FREE_WIDGETS: readonly WidgetView[] = ['days', 'lamp', 'actions'];
const ALL_VIEWS: readonly WidgetView[] = ['days', 'anniversary', 'photo', 'question', 'lamp', 'plan', 'notes', 'actions', 'visit'];

function palette(scheme: 'light' | 'dark', accent: AccentName): WidgetColors {
  const colors = themeColors(scheme, accent);
  return {
    background: colors.background,
    surface: colors.backgroundElement,
    text: colors.text,
    textSecondary: colors.textSecondary,
    primary: colors.primaryText,
    primarySoft: colors.primarySoft,
    onPrimary: colors.onPrimary,
  };
}

const numberFormat = new Intl.NumberFormat('en-US');

function dateLabel(day: string, options: Intl.DateTimeFormatOptions): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', options);
}

/** Local midnight of a `YYYY-MM-DD` day. */
function midnight(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const clean = (value: string | null | undefined) => {
  const text = value?.trim();
  return text ? text : null;
};

/** One day's props: what every widget shows on `day`. */
export function buildWidgetProps(source: WidgetSource, day: string, options: WidgetBuildOptions, shownAt: Date = midnight(day)): EverUsWidgetProps {
  const me = clean(source.myName);
  const partner = clean(source.partnerName);
  const names = clean(source.coupleTitle) ?? (me ? s.names(me, partner) : null);
  const props: EverUsWidgetProps = {
    ready: false,
    palettes: { light: palette('light', options.accent), dark: palette('dark', options.accent) },
    ink: { text: HeroInk.text, muted: HeroInk.muted, scrim: [...PhotoScrim.colors] },
    text: {
      brand: s.brand,
      countLabel: s.daysTogether(2),
      anniversaryLabel: s.anniversaryLabel,
      questionLabel: s.questionLabel,
      questionEmpty: s.questionEmpty,
      emptyTitle: s.emptyTitle,
      emptyHint: s.emptyHint,
      photoHint: s.photoHint,
      sampleNames: s.sampleNames,
      lockedTitle: s.lockedTitle,
      lockedHint: s.lockedHint,
      lampLabel: s.lampLabel,
      planLabel: s.planLabel,
      planEmpty: s.planEmpty,
      notesLabel: s.notesLabel,
      actionHeart: s.actionHeart,
      actionNote: s.actionNote,
      actionQuestion: s.actionQuestion,
      actionMemory: s.actionMemory,
      visitLabel: s.visitLabel,
      visitEmpty: s.visitEmpty,
    },
    urls: WIDGET_LINKS,
  };
  if (names) props.names = names;
  if (source.photo) props.photo = source.photo;
  const question = source.questions[day];
  if (question) props.question = question;
  // Heart lamp: glows while a heart from the partner is waiting (the same rule as the lamp screen).
  const waiting = heartWaiting(source.heart ? { id: source.heart.id, deliveredAt: new Date(source.heart.at).toISOString() } : null, source.heartFelt, shownAt.getTime());
  const who = partner ?? s.partnerFallback;
  props.lampWaiting = waiting;
  props.lampTitle = waiting ? s.lampWaitingTitle(who) : s.lampTitle;
  props.lampHint = waiting ? s.lampWaitingHint : s.lampHint(who);
  // Next plan: the first planned date that hasn't passed on the day shown.
  const next = source.plans.find((plan) => plan.day >= day);
  if (next) {
    const inDays = Math.round((midnight(next.day).getTime() - midnight(day).getTime()) / 86_400_000);
    props.planTitle = next.title;
    props.planCount = inDays === 0 ? s.anniversaryToday : numberFormat.format(inDays);
    props.planUnit = inDays === 0 ? s.anniversaryTodayUnit : s.daysToGo(inDays);
    props.planDate = dateLabel(next.day, { weekday: 'short', month: 'short', day: 'numeric' });
  } else {
    props.planEmpty = s.planEmpty;
  }
  // Next visit (EverUs Pro, so a Free phone's widget process never holds it): counted down to the day shown, 'Today!' on the day.
  if (options.plus) {
    const visit = nextVisitFrom(source.visits.plans, source.visits.free, day);
    const inDays = visit ? daysBetween(day, visit.day) : -1;
    if (visit && inDays >= 0) {
      props.visitToday = inDays === 0;
      props.visitCount = inDays === 0 ? s.visitToday : numberFormat.format(inDays);
      props.visitUnit = inDays === 0 ? s.visitTodayUnit : s.daysToGo(inDays);
      props.visitDate = dateLabel(visit.day, { weekday: 'short', month: 'short', day: 'numeric' });
      props.visitInline = s.visitInline(inDays);
      const title = visit.from === 'free' ? clean(source.visits.freeNote) : clean(source.visits.plans.find((plan) => plan.id === visit.planId)?.route);
      if (title) props.visitTitle = title;
    } else {
      props.visitEmpty = s.visitEmpty;
    }
  }
  // Love notes.
  props.notesCount = numberFormat.format(source.unreadNotes);
  props.notesTitle = s.notesTitle(source.unreadNotes);
  props.notesHint = source.unreadNotes > 0 ? s.notesFrom(who) : s.notesWrite(who);
  if (!options.plus) props.locked = ALL_VIEWS.filter((view) => !FREE_WIDGETS.includes(view));

  const start = source.startDate && /^\d{4}-\d{2}-\d{2}$/.test(source.startDate) ? source.startDate : null;
  if (!start) return props;

  // Counted at the day's midnight, so each entry is that day's figure.
  const at = midnight(day);
  const together = togetherParts(start, at);
  const anniversary = nextAnniversary(start, at);
  const count = numberFormat.format(together.totalDays);
  return {
    ...props,
    ready: true,
    count,
    countLabel: s.daysTogether(together.totalDays),
    inlineCount: s.daysTogetherInline(count, together.totalDays),
    since: s.since(dateLabel(start, { month: 'short', day: 'numeric', year: 'numeric' })),
    parts: s.parts(together.years, together.months, together.days),
    annivToday: anniversary.inDays === 0,
    annivCount: anniversary.inDays === 0 ? s.anniversaryToday : numberFormat.format(anniversary.inDays),
    annivUnit: anniversary.inDays === 0 ? s.anniversaryTodayUnit : s.daysToGo(anniversary.inDays),
    annivTitle: anniversary.inDays === 0 ? s.anniversaryTodayTitle(anniversary.years) : s.anniversaryTitle(anniversary.years),
    annivDate: dateLabel(anniversary.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
    annivInline: s.anniversaryInline(anniversary.years, anniversary.inDays),
  };
}

/** The week of entries from `now`: the first shows at once, each next one at its local midnight. */
export function buildWidgetTimeline(source: WidgetSource, now: Date, options: WidgetBuildOptions): WidgetTimelineEntry[] {
  const today = localDay(now);
  const count = Math.max(1, options.days ?? 7);
  const entries = Array.from({ length: count }, (_, index) => {
    const day = addDays(today, index);
    const date = index === 0 ? now : midnight(day);
    return { date, day, props: buildWidgetProps(source, day, options, date) };
  });
  // A heart still waiting gets its own entry for the moment it grows old, so the lamp goes dark by itself.
  if (source.heart && entries[0].props.lampWaiting) {
    const date = new Date(source.heart.at + HEART_FRESH_MS);
    const day = localDay(date);
    entries.push({ date, day, props: buildWidgetProps(source, day, options, date) });
    entries.sort((a, b) => a.date.getTime() - b.date.getTime());
  }
  return entries;
}

/** The days the timeline covers, so the reader knows which questions to look up. */
export function timelineDays(now: Date, days = 7): string[] {
  const today = localDay(now);
  return Array.from({ length: Math.max(1, days) }, (_, index) => addDays(today, index));
}
