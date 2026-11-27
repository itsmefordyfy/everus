/**
 * Ask Evy's wire protocol: the request each mode sends, what each answers, the error codes and the size caps. Pure, and
 * shared by the app and the server route (`app/api/companion+api.ts`), which imports this file by its path (a route
 * can't import the feature's index, which pulls in screens).
 *
 * Every request is validated here on the server before anything is asked of Gemini; the app sends only what the
 * person chose to send (never the private journal unless they attached an entry).
 */

export const COMPANION_MODES = ['draft', 'starters', 'date_ideas', 'gifts', 'checkin_summary', 'memory_search', 'recap', 'chat'] as const;
export type CompanionMode = (typeof COMPANION_MODES)[number];

export const DRAFT_KINDS = ['message', 'apology'] as const;
export type DraftKind = (typeof DRAFT_KINDS)[number];

export const DRAFT_TONES = ['gentle', 'playful', 'heartfelt', 'romantic', 'simple'] as const;
export type DraftTone = (typeof DRAFT_TONES)[number];

/**
 * Each partner's "Let Evy read our check-ins" choice is an `answers` row with this gate (id `<gate>:<memberId>`,
 * value `yes` / `no`). The server's reveal rule shows a partner's answer only to a member who answered the same gate, so
 * each sees the other's choice once both have chosen; the route checks both rows before a check-in summary.
 */
export const CONSENT_GATE = 'ai-consent';
export const CONSENT_PROMPT_ID = 'ai-consent';
export const consentRowId = (memberId: string) => `${CONSENT_GATE}:${memberId}`;

/** Fair use per couple per UTC day (the design: 100 requests a day), counted by `everus_ai_take`. */
export const AI_DAILY_LIMIT = 100;

/**
 * Without EverUs Pro, a person may send Evy 3 chat messages in all, ever (owner, 2026-11-23, as CarMind's Free): counted
 * on the server per person (`everus_ai_free_*`), never renewed. Only the free chat counts; the other modes stay Pro.
 */
export const AI_FREE_MESSAGE_LIMIT = 3;

/** What the person has of Ask Evy: Pro (the couple's plan, fair use), or Free with how many of the 3 are used. */
export type CompanionQuota = { plan: 'pro' } | { plan: 'free'; used: number; limit: number };

/** A chat's id as the server accepts it (the app's own ids). */
export const CONVERSATION_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * The unit a Free message is counted under: the chat and how many questions it holds by now, so asking the same
 * question again (a retry, "ask again") reuses it and is never counted twice, and every new question is a new one.
 */
export function freeMessageUnit(conversationId: string, messages: readonly ChatTurn[]): string {
  const asked = messages.filter((turn) => turn.role === 'user').length;
  return `${conversationId}-m${Math.max(1, asked)}`;
}

/** How many Free messages are left (never below 0). */
export function freeMessagesLeft(quota: CompanionQuota | null): number | null {
  if (!quota || quota.plan !== 'free') return null;
  return Math.max(0, quota.limit - quota.used);
}

/** Size caps (characters, or items for lists). The app trims to them before sending; the server refuses anything over. */
export const CAPS = {
  intent: 500,
  context: 1000,
  theme: 120,
  budget: 60,
  place: 120,
  interest: 40,
  interests: 10,
  availability: 120,
  preferences: 1000,
  occasion: 80,
  week: 10,
  question: 300,
  answer: 1000,
  checkinAnswers: 20,
  memoryId: 64,
  memoryTitle: 120,
  memoryCaption: 500,
  date: 10,
  memories: 300,
  recapMemories: 60,
  milestones: 30,
  milestoneTitle: 120,
  messages: 12,
  message: 2000,
  journalTitle: 120,
  journalBody: 4000,
  /** The whole request body, in characters. */
  body: 250_000,
} as const;

export type MemoryItem = { id: string; title: string; caption: string | null; date: string; place: string | null };
export type RecapMemory = Omit<MemoryItem, 'id'>;
export type RecapMilestone = { title: string; date: string };
export type CheckinPair = { question: string; mine: string | null; partner: string | null };
export type ChatTurn = { role: 'user' | 'assistant'; text: string };
/** A private journal entry the person explicitly attached to one message. Never sent otherwise. */
export type JournalAttachment = { kind: 'journal'; title: string | null; body: string };

export type DraftRequest = { mode: 'draft'; kind: DraftKind; intent: string; tone: DraftTone; context?: string };
export type StartersRequest = { mode: 'starters'; theme: string };
export type DateIdeasRequest = { mode: 'date_ideas'; budget?: string; place?: string; interests: string[]; availability?: string };
export type GiftsRequest = { mode: 'gifts'; preferences: string; budget?: string; occasion?: string };
export type CheckinSummaryRequest = { mode: 'checkin_summary'; consent: { me: true; partner: true }; week: string; answers: CheckinPair[] };
export type MemorySearchRequest = { mode: 'memory_search'; question: string; memories: MemoryItem[] };
export type RecapRequest = { mode: 'recap'; year: number; memories: RecapMemory[]; milestones: RecapMilestone[] };
/** `conversationId`: the chat's own id (what a Free message is counted under); older apps send none. */
export type ChatRequest = { mode: 'chat'; messages: ChatTurn[]; attachment?: JournalAttachment; conversationId?: string; context?: ChatContext };

/**
 * What the phone tells Evy about this couple with a chat message (owner, 2026-11-23: personalised conversations). Only the
 * couple's own dates and what is already **shared** with the partner (titles of shared plans, memories and milestones), never
 * the journal, mood, Only-me items or anyone's notes. Optional and lenient: a malformed field is dropped, never an error,
 * and an older server that doesn't know it simply ignores it.
 */
export type ChatContext = {
  /** The phone's local day, so "this weekend" and "soon" mean something. */
  today: string;
  togetherSince?: string;
  anniversary?: { inDays: number; years: number };
  coming?: { title: string; date: string }[];
  plans?: { title: string; kind: string; date?: string }[];
  dreams?: string[];
  memories?: { title: string; date: string; place?: string }[];
  apart?: { nextVisit?: string; note?: string };
};

/** Caps for the context (items per list, characters per field). */
export const CONTEXT_CAPS = { items: 8, title: 80, place: 60, kind: 20, note: 80 } as const;

export type CompanionRequest =
  | DraftRequest
  | StartersRequest
  | DateIdeasRequest
  | GiftsRequest
  | CheckinSummaryRequest
  | MemorySearchRequest
  | RecapRequest
  | ChatRequest;

export type DateIdea = { title: string; summary: string; itinerary: string[]; cost: string | null };
export type GiftIdea = { title: string; why: string; priceRange: string };
export type MemoryMatch = { id: string; why: string };
export type RecapSection = { heading: string; body: string };

export type CompanionResults = {
  draft: { drafts: string[] };
  starters: { starters: string[] };
  date_ideas: { ideas: DateIdea[] };
  gifts: { ideas: GiftIdea[] };
  checkin_summary: { summary: string; highlights: string[]; suggestion: string | null };
  memory_search: { matches: MemoryMatch[] };
  recap: { title: string; sections: RecapSection[]; closing: string | null };
  chat: { reply: string };
};
export type CompanionResult<M extends CompanionMode = CompanionMode> = CompanionResults[M];

/** The day's use, as `everus_ai_take` counted it. */
export type CompanionUsage = { used: number; limit: number };

/**
 * Errors the route answers (`{ error }`), plus `offline` and `timeout`, which only the app sees.
 * - `not_configured`: the server has no Gemini key or Supabase secret (Ask Evy isn't switched on yet).
 * - `not_signed_in`: no or an expired identity token. `not_linked`: this phone isn't in a couple.
 * - `no_plan`: the couple has no EverUs AI. `consent_required`: a check-in summary without both partners' yes.
 * - `limit`: the couple's fair use for today is used. `free_limit`: this person's 3 free messages are used (Pro only now). `bad_request`: the request didn't pass the checks.
 * - `busy`: Gemini is at capacity; try again. `unavailable`: the AI service refused (billing, region) or Supabase is down.
 * - `bad_reply`: Gemini answered something that failed the checks.
 */
export type CompanionErrorCode =
  | 'not_configured'
  | 'not_signed_in'
  | 'not_linked'
  | 'no_plan'
  | 'consent_required'
  | 'limit'
  | 'free_limit'
  | 'bad_request'
  | 'busy'
  | 'unavailable'
  | 'bad_reply'
  | 'unknown'
  | 'offline'
  | 'timeout';

export const SERVER_ERROR_CODES: readonly CompanionErrorCode[] = [
  'not_configured',
  'not_signed_in',
  'not_linked',
  'no_plan',
  'consent_required',
  'limit',
  'free_limit',
  'bad_request',
  'busy',
  'unavailable',
  'bad_reply',
  'unknown',
];

export type CompanionSuccess<M extends CompanionMode = CompanionMode> = { mode: M; result: CompanionResult<M>; usage: CompanionUsage; quota?: CompanionQuota };
export type CompanionFailure = { error: CompanionErrorCode; usage?: CompanionUsage; quota?: CompanionQuota };

// ---------------------------------------------------------------------------------------------
// Validation (no zod in this app: small readers that narrow `unknown`)

export type ValidationResult = { ok: true; request: CompanionRequest } | { ok: false; error: 'bad_request' | 'consent_required'; field?: string };

class Invalid extends Error {
  constructor(readonly field: string) {
    super(field);
  }
}

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A trimmed, non-empty string of at most `max` characters. */
function text(source: Fields, field: string, max: number): string {
  const value = source[field];
  if (typeof value !== 'string') throw new Invalid(field);
  const trimmed = value.trim();
  if (trimmed === '' || trimmed.length > max) throw new Invalid(field);
  return trimmed;
}

/** Like `text`, but absent, null or blank is `undefined`. */
function optionalText(source: Fields, field: string, max: number): string | undefined {
  const value = source[field];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new Invalid(field);
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  if (trimmed.length > max) throw new Invalid(field);
  return trimmed;
}

/** Like `optionalText`, but blank reads as null (fields a memory may lack). */
function nullableText(source: Fields, field: string, max: number): string | null {
  return optionalText(source, field, max) ?? null;
}

function oneOf<T extends string>(source: Fields, field: string, options: readonly T[]): T {
  const value = source[field];
  if (typeof value !== 'string' || !(options as readonly string[]).includes(value)) throw new Invalid(field);
  return value as T;
}

function list(source: Fields, field: string, max: number, { required = false } = {}): unknown[] {
  const value = source[field];
  if (value === undefined && !required) return [];
  if (!Array.isArray(value) || value.length > max || (required && value.length === 0)) throw new Invalid(field);
  return value;
}

function object(value: unknown, field: string): Fields {
  if (!isObject(value)) throw new Invalid(field);
  return value;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function day(source: Fields, field: string): string {
  const value = text(source, field, CAPS.date);
  if (!DAY.test(value)) throw new Invalid(field);
  return value;
}

const MEMORY_ID = /^[A-Za-z0-9_:-]+$/;

function memoryItem(value: unknown): MemoryItem {
  const item = object(value, 'memories');
  const id = text(item, 'id', CAPS.memoryId);
  if (!MEMORY_ID.test(id)) throw new Invalid('memories');
  return {
    id,
    title: text(item, 'title', CAPS.memoryTitle),
    caption: nullableText(item, 'caption', CAPS.memoryCaption),
    date: day(item, 'date'),
    place: nullableText(item, 'place', CAPS.place),
  };
}

function readRequest(body: Fields): CompanionRequest {
  const mode = oneOf(body, 'mode', COMPANION_MODES);
  switch (mode) {
    case 'draft': {
      const context = optionalText(body, 'context', CAPS.context);
      return { mode, kind: oneOf(body, 'kind', DRAFT_KINDS), intent: text(body, 'intent', CAPS.intent), tone: oneOf(body, 'tone', DRAFT_TONES), ...(context ? { context } : {}) };
    }
    case 'starters':
      return { mode, theme: text(body, 'theme', CAPS.theme) };
    case 'date_ideas': {
      const interests = list(body, 'interests', CAPS.interests).map((value) => {
        if (typeof value !== 'string' || value.trim() === '' || value.trim().length > CAPS.interest) throw new Invalid('interests');
        return value.trim();
      });
      const request: DateIdeasRequest = { mode, interests };
      const budget = optionalText(body, 'budget', CAPS.budget);
      const place = optionalText(body, 'place', CAPS.place);
      const availability = optionalText(body, 'availability', CAPS.availability);
      if (budget) request.budget = budget;
      if (place) request.place = place;
      if (availability) request.availability = availability;
      return request;
    }
    case 'gifts': {
      const request: GiftsRequest = { mode, preferences: text(body, 'preferences', CAPS.preferences) };
      const budget = optionalText(body, 'budget', CAPS.budget);
      const occasion = optionalText(body, 'occasion', CAPS.occasion);
      if (budget) request.budget = budget;
      if (occasion) request.occasion = occasion;
      return request;
    }
    case 'checkin_summary': {
      // Both partners must have said yes; the route also checks both consent rows on the server.
      const consent = body.consent;
      if (!isObject(consent) || consent.me !== true || consent.partner !== true) throw new ConsentMissing();
      const answers = list(body, 'answers', CAPS.checkinAnswers, { required: true }).map((value) => {
        const pair = object(value, 'answers');
        const entry: CheckinPair = { question: text(pair, 'question', CAPS.question), mine: nullableText(pair, 'mine', CAPS.answer), partner: nullableText(pair, 'partner', CAPS.answer) };
        return entry;
      });
      if (!answers.some((pair) => pair.mine !== null && pair.partner !== null)) throw new Invalid('answers');
      return { mode, consent: { me: true, partner: true }, week: text(body, 'week', CAPS.week), answers };
    }
    case 'memory_search': {
      const memories = list(body, 'memories', CAPS.memories, { required: true }).map(memoryItem);
      if (new Set(memories.map((memory) => memory.id)).size !== memories.length) throw new Invalid('memories');
      return { mode, question: text(body, 'question', CAPS.question), memories };
    }
    case 'recap': {
      const year = body.year;
      if (typeof year !== 'number' || !Number.isInteger(year) || year < 1900 || year > 2200) throw new Invalid('year');
      const memories = list(body, 'memories', CAPS.recapMemories).map((value) => {
        const { title, caption, date, place } = memoryItem({ ...object(value, 'memories'), id: 'm' });
        return { title, caption, date, place };
      });
      const milestones = list(body, 'milestones', CAPS.milestones).map((value) => {
        const item = object(value, 'milestones');
        return { title: text(item, 'title', CAPS.milestoneTitle), date: day(item, 'date') };
      });
      if (memories.length === 0 && milestones.length === 0) throw new Invalid('memories');
      return { mode, year, memories, milestones };
    }
    case 'chat': {
      const messages = list(body, 'messages', CAPS.messages, { required: true }).map((value) => {
        const turn = object(value, 'messages');
        return { role: oneOf(turn, 'role', ['user', 'assistant'] as const), text: text(turn, 'text', CAPS.message) };
      });
      if (messages[messages.length - 1]?.role !== 'user') throw new Invalid('messages');
      const request: ChatRequest = { mode, messages };
      const context = cleanChatContext(body.context);
      if (context) request.context = context;
      if (body.conversationId !== undefined && body.conversationId !== null) {
        if (typeof body.conversationId !== 'string' || !CONVERSATION_ID.test(body.conversationId)) throw new Invalid('conversationId');
        request.conversationId = body.conversationId;
      }
      if (body.attachment !== undefined && body.attachment !== null) {
        const attachment = object(body.attachment, 'attachment');
        if (attachment.kind !== 'journal') throw new Invalid('attachment');
        request.attachment = { kind: 'journal', title: nullableText(attachment, 'title', CAPS.journalTitle), body: text(attachment, 'body', CAPS.journalBody) };
      }
      return request;
    }
  }
}

class ConsentMissing extends Error {}

/** Checks a request body (already parsed JSON) and returns a clean copy with only the known fields, trimmed. */
export function validateCompanionRequest(body: unknown): ValidationResult {
  if (!isObject(body)) return { ok: false, error: 'bad_request' };
  try {
    return { ok: true, request: readRequest(body) };
  } catch (error) {
    if (error instanceof ConsentMissing) return { ok: false, error: 'consent_required' };
    if (error instanceof Invalid) return { ok: false, error: 'bad_request', field: error.field };
    throw error;
  }
}

/** Trims `value` to at most `max` characters (on a word boundary when one is near), for the app's side of the caps. */
const CONTEXT_DAY = /^\d{4}-\d{2}-\d{2}$/;
const asDay = (value: unknown): string | undefined => (typeof value === 'string' && CONTEXT_DAY.test(value) ? value : undefined);
const asText = (value: unknown, max: number): string | undefined => (typeof value === 'string' && value.trim() ? clip(value, max) : undefined);
const asInt = (value: unknown, min: number, max: number): number | undefined => (typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : undefined);

/** A request's `context`, cleaned field by field: unknown fields dropped, text trimmed and clipped, lists capped. Undefined without a valid `today`. */
export function cleanChatContext(value: unknown): ChatContext | undefined {
  if (!isObject(value)) return undefined;
  const today = asDay(value.today);
  if (!today) return undefined;
  const items = <T,>(raw: unknown, map: (item: Fields) => T | undefined): T[] =>
    (Array.isArray(raw) ? raw : [])
      .slice(0, CONTEXT_CAPS.items)
      .map((item) => (isObject(item) ? map(item) : undefined))
      .filter((item): item is T => item !== undefined);
  const context: ChatContext = { today };
  const since = asDay(value.togetherSince);
  if (since) context.togetherSince = since;
  if (isObject(value.anniversary)) {
    const inDays = asInt(value.anniversary.inDays, 0, 366);
    const years = asInt(value.anniversary.years, 0, 100);
    if (inDays !== undefined && years !== undefined) context.anniversary = { inDays, years };
  }
  const coming = items(value.coming, (item) => {
    const title = asText(item.title, CONTEXT_CAPS.title);
    const date = asDay(item.date);
    return title && date ? { title, date } : undefined;
  });
  if (coming.length) context.coming = coming;
  const plans = items(value.plans, (item) => {
    const title = asText(item.title, CONTEXT_CAPS.title);
    const kind = asText(item.kind, CONTEXT_CAPS.kind);
    if (!title || !kind) return undefined;
    const date = asDay(item.date);
    return date ? { title, kind, date } : { title, kind };
  });
  if (plans.length) context.plans = plans;
  const dreams = (Array.isArray(value.dreams) ? value.dreams : [])
    .slice(0, CONTEXT_CAPS.items)
    .map((item) => asText(item, CONTEXT_CAPS.title))
    .filter((item): item is string => item !== undefined);
  if (dreams.length) context.dreams = dreams;
  const memories = items(value.memories, (item) => {
    const title = asText(item.title, CONTEXT_CAPS.title);
    const date = asDay(item.date);
    if (!title || !date) return undefined;
    const place = asText(item.place, CONTEXT_CAPS.place);
    return place ? { title, date, place } : { title, date };
  });
  if (memories.length) context.memories = memories;
  if (isObject(value.apart)) {
    const nextVisit = asDay(value.apart.nextVisit);
    const note = asText(value.apart.note, CONTEXT_CAPS.note);
    if (nextVisit || note) context.apart = { ...(nextVisit ? { nextVisit } : {}), ...(note ? { note } : {}) };
  }
  return context;
}

export function clip(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  const cut = trimmed.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export const isCompanionMode = (value: unknown): value is CompanionMode => typeof value === 'string' && (COMPANION_MODES as readonly string[]).includes(value);

/** EverUs AI is on while the couple's `ai_until` (an ISO timestamp from the server) is in the future. */
export function aiPlanActive(aiUntil: unknown, now: Date): boolean {
  if (typeof aiUntil !== 'string') return false;
  const until = Date.parse(aiUntil);
  return Number.isFinite(until) && until > now.getTime();
}
