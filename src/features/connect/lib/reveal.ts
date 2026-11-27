/**
 * The reveal state of one gate, from the answer rows this phone holds. The server sends the partner's row only after
 * mine exists (`everus_pull`), so locally "the partner's row is here" means "it has been revealed". Before I answer, the
 * view never carries the partner's row, even if one is somehow on the phone (an archive after unlinking), so no screen
 * can hint at it.
 */

export type RevealState = 'unanswered' | 'waiting' | 'revealed';

/** The columns the reveal needs (an `AnswerRow` has them all). */
export type GateAnswer = { gate: string; member_id: string; prompt_id: string; value: string | null; updated_at: string; deleted_at?: string | null };

export type GateView<T extends GateAnswer = GateAnswer> = { state: RevealState; mine: T | null; partner: T | null };

/** Rows of `gate` only: answers of other gates (another day, another time zone's today) never pair up. */
export function revealView<T extends GateAnswer>(rows: readonly T[], me: string, gate: string): GateView<T> {
  const live = rows.filter((row) => row.gate === gate && !row.deleted_at);
  const mine = live.find((row) => row.member_id === me) ?? null;
  if (!mine) return { state: 'unanswered', mine: null, partner: null };
  // A couple has two members; the newest other row wins should an old member's linger after a reconnect.
  const others = live.filter((row) => row.member_id !== me).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const partner = others[0] ?? null;
  return { state: partner ? 'revealed' : 'waiting', mine, partner };
}

/** The prompt a gate is about: the one saved with an answer (an older bank may have rotated differently), else `fallback`. */
export function promptForGate(view: GateView, fallback: string): string {
  return view.mine?.prompt_id ?? view.partner?.prompt_id ?? fallback;
}

/** All gates' views at once, keyed by gate (history lists). */
export function revealViews<T extends GateAnswer>(rows: readonly T[], me: string): Map<string, GateView<T>> {
  const gates = new Set(rows.map((row) => row.gate));
  return new Map([...gates].map((gate) => [gate, revealView(rows, me, gate)]));
}
