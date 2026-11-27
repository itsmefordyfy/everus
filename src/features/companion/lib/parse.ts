/**
 * Reads what Gemini answered into each mode's result, or null when it doesn't hold up (the route then answers
 * `bad_reply`). Anything a model returns is untrusted: shapes are checked, text is trimmed and capped, memory ids must
 * be ones the app sent, and nothing else passes through. The app runs the same reader on saved history.
 */
import type { CompanionMode, CompanionRequest, CompanionResult, CompanionResults, DateIdea, GiftIdea, MemoryMatch, RecapSection } from './protocol';

/** Longest piece of text kept from a reply, by kind. */
const MAX = { line: 160, sentence: 400, paragraph: 1200, reply: 4000 } as const;

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A trimmed string, cut to `max`; null for anything else or blank. */
function str(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed === '') return null;
  return trimmed.length > max ? `${trimmed.slice(0, max - 1).trimEnd()}…` : trimmed;
}

function strList(value: unknown, max: number, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => str(item, max)).filter((item): item is string => item !== null).slice(0, limit);
}

/** The JSON object in a reply, also when a model wrapped it in a code fence. */
export function readJsonObject(text: string): Fields | null {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function dateIdea(value: unknown): DateIdea | null {
  if (!isObject(value)) return null;
  const title = str(value.title, MAX.line);
  const summary = str(value.summary, MAX.sentence);
  const itinerary = strList(value.itinerary, MAX.line, 6);
  if (!title || !summary) return null;
  return { title, summary, itinerary, cost: str(value.cost, MAX.line) };
}

function giftIdea(value: unknown): GiftIdea | null {
  if (!isObject(value)) return null;
  const title = str(value.title, MAX.line);
  const why = str(value.why, MAX.sentence);
  const priceRange = str(value.priceRange, MAX.line);
  if (!title || !why || !priceRange) return null;
  return { title, why, priceRange };
}

function recapSection(value: unknown): RecapSection | null {
  if (!isObject(value)) return null;
  const heading = str(value.heading, MAX.line);
  const body = str(value.body, MAX.paragraph);
  return heading && body ? { heading, body } : null;
}

const present = <T>(items: (T | null)[]): T[] => items.filter((item): item is T => item !== null);

/** A structured result from its JSON object, or null. `knownIds` limits memory matches to what was sent. */
export function readResult<M extends CompanionMode>(mode: M, json: Fields, knownIds?: ReadonlySet<string>): CompanionResult<M> | null {
  const result = readAny(mode, json, knownIds);
  return result as CompanionResult<M> | null;
}

function readAny(mode: CompanionMode, json: Fields, knownIds?: ReadonlySet<string>): CompanionResults[CompanionMode] | null {
  switch (mode) {
    case 'draft': {
      const drafts = [...new Set(strList(json.drafts, MAX.paragraph, 10))].slice(0, 3);
      return drafts.length ? { drafts } : null;
    }
    case 'starters': {
      const starters = [...new Set(strList(json.starters, MAX.sentence, 20))].slice(0, 8);
      return starters.length ? { starters } : null;
    }
    case 'date_ideas': {
      const ideas = Array.isArray(json.ideas) ? present(json.ideas.map(dateIdea)).slice(0, 5) : [];
      return ideas.length ? { ideas } : null;
    }
    case 'gifts': {
      const ideas = Array.isArray(json.ideas) ? present(json.ideas.map(giftIdea)).slice(0, 6) : [];
      return ideas.length ? { ideas } : null;
    }
    case 'checkin_summary': {
      const summary = str(json.summary, MAX.paragraph);
      if (!summary) return null;
      return { summary, highlights: strList(json.highlights, MAX.sentence, 4), suggestion: str(json.suggestion, MAX.sentence) };
    }
    case 'memory_search': {
      if (!Array.isArray(json.matches)) return null;
      const seen = new Set<string>();
      const matches: MemoryMatch[] = [];
      for (const item of json.matches) {
        if (!isObject(item)) continue;
        const id = typeof item.id === 'string' ? item.id.trim() : '';
        // Only ids the app sent: a made-up id would open nothing, or something the asker didn't ask about.
        if (!id || seen.has(id) || (knownIds && !knownIds.has(id))) continue;
        seen.add(id);
        matches.push({ id, why: str(item.why, MAX.line) ?? '' });
      }
      // No match is a real answer ("nothing fits"), not a failure.
      return { matches: matches.slice(0, 10) };
    }
    case 'recap': {
      const title = str(json.title, MAX.line);
      const sections = Array.isArray(json.sections) ? present(json.sections.map(recapSection)).slice(0, 6) : [];
      if (!title || sections.length === 0) return null;
      return { title, sections, closing: str(json.closing, MAX.sentence) };
    }
    case 'chat': {
      const reply = str(json.reply, MAX.reply);
      return reply ? { reply } : null;
    }
  }
}

/** Gemini's reply text for `request`, read into its result; null when it fails the checks. */
export function parseCompanionReply(request: CompanionRequest, text: string): CompanionResult | null {
  if (request.mode === 'chat') {
    const reply = str(text, MAX.reply);
    return reply ? { reply } : null;
  }
  const json = readJsonObject(text);
  if (!json) return null;
  const knownIds = request.mode === 'memory_search' ? new Set(request.memories.map((memory) => memory.id)) : undefined;
  return readResult(request.mode, json, knownIds);
}
