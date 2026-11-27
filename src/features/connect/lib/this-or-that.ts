import type { ThisOrThatPair } from '../content/this-or-that';
import { gateSubject } from './gates';
import { revealView, type GateAnswer } from './reveal';
import { seededShuffle } from './shuffle';

export type Choice = 'a' | 'b';

/** How many pairs one round offers. */
export const ROUND_SIZE = 10;

export function parseChoice(value: string | null | undefined): Choice | null {
  return value === 'a' || value === 'b' ? value : null;
}

/** A round: up to `size` pairs I haven't answered yet, in an order mixed by `seed` (one seed per round). */
export function roundPairs(pairs: readonly ThisOrThatPair[], answered: ReadonlySet<string>, seed: number, size = ROUND_SIZE): ThisOrThatPair[] {
  return seededShuffle(
    pairs.filter((pair) => !answered.has(pair.id)),
    seed,
  ).slice(0, size);
}

export type ThisOrThatItem = { pair: ThisOrThatPair; mine: Choice; partner: Choice | null; match: boolean | null };

export type MatchSummary = { items: ThisOrThatItem[]; /** Pairs both answered. */ both: number; matches: number };

/**
 * Every pair I answered, with the partner's choice once it has been revealed (it arrives only after mine), and how
 * often we chose the same. `only` limits it to one round's pairs.
 */
export function matchSummary(pairs: readonly ThisOrThatPair[], rows: readonly GateAnswer[], me: string, only?: readonly string[]): MatchSummary {
  const wanted = only ? new Set(only) : null;
  const byId = new Map(pairs.map((pair) => [pair.id, pair]));
  const gates = [...new Set(rows.map((row) => row.gate))];
  const items: ThisOrThatItem[] = [];
  for (const gate of gates) {
    const pairId = gateSubject(gate, 'tot');
    const pair = pairId ? byId.get(pairId) : undefined;
    if (!pair || (wanted && !wanted.has(pair.id))) continue;
    const view = revealView(rows, me, gate);
    const mine = parseChoice(view.mine?.value);
    if (!mine) continue;
    const partner = parseChoice(view.partner?.value);
    items.push({ pair, mine, partner, match: partner ? partner === mine : null });
  }
  const order = new Map((only ?? pairs.map((pair) => pair.id)).map((id, index) => [id, index]));
  items.sort((a, b) => (order.get(a.pair.id) ?? 0) - (order.get(b.pair.id) ?? 0));
  const both = items.filter((item) => item.partner).length;
  return { items, both, matches: items.filter((item) => item.match).length };
}
