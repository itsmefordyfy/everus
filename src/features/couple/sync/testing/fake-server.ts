/**
 * For tests only: the couple's server in memory, close enough to `everus_push` / `everus_pull` for the
 * engine's tests: last write wins on `updated_at` (older or equal ignored), `updated_by` forced to the
 * caller, tombstones without content, ownership of answers and notes, the reveals (answers by gate,
 * notes by `deliver_at`, capsule items by `unlock_at`) and the bump that moves a just-revealed answer
 * past the partner's cursor, `not_member`, `bad_record`, and pages ordered by (server_at, tbl, id).
 */
import { CoupleError, type CoupleServer, type PullCursor, type PulledRecord, type PushRecord } from '../../api/protocol';

type Stored = { tbl: string; id: string; data: Record<string, unknown>; updated_at: string; updated_by: string; deleted: boolean; serverMs: number };

const TOMB_KEYS = ['member_id', 'gate', 'from_member', 'created_by', 'capsule_id'];

export class FakeCoupleServer {
  readonly records = new Map<string, Stored>();
  readonly members: Set<string>;
  /** Every batch each member pushed, as sent. */
  readonly pushes: { by: string; records: PushRecord[] }[] = [];
  /** `tbl/id` the server refuses as malformed. */
  readonly refuse = new Set<string>();
  /** Tables the server's `everus_push` doesn't allow yet (`bad_table`, detail `tbl/id`). */
  readonly unknownTables = new Set<string>();
  /** The server's wall clock for reveals. */
  now = new Date('2026-11-22T12:00:00.000Z');
  /** Called with each batch before it is applied (tests change the phone meanwhile). */
  onPush: ((by: string, records: PushRecord[]) => Promise<void> | void) | null = null;
  private clock = Date.parse('2026-11-22T00:00:00.000Z');

  constructor(members: string[]) {
    this.members = new Set(members);
  }

  private tick(): number {
    this.clock += 1;
    return this.clock;
  }

  row(tbl: string, id: string): Stored | undefined {
    return this.records.get(`${tbl}/${id}`);
  }

  private canSee(me: string, row: Stored): boolean {
    if (row.deleted) return true;
    const ts = (value: unknown) => (typeof value === 'string' ? Date.parse(value) : -Infinity);
    if (row.tbl === 'answers') {
      if (row.data.member_id === me) return true;
      return [...this.records.values()].some((other) => other.tbl === 'answers' && !other.deleted && other.data.gate === row.data.gate && other.data.member_id === me);
    }
    if (row.tbl === 'notes') return row.updated_by === me || row.data.from_member === me || ts(row.data.deliver_at) <= this.now.getTime();
    if (row.tbl === 'capsule_items') {
      if (row.updated_by === me || row.data.created_by === me) return true;
      const capsule = this.row('capsules', String(row.data.capsule_id));
      return !!capsule && !capsule.deleted && ts(capsule.data.unlock_at) <= this.now.getTime();
    }
    return true;
  }

  async push(me: string, records: PushRecord[]): Promise<number> {
    if (!this.members.has(me)) throw new CoupleError('not_member');
    if (records.length > 500) throw new CoupleError('batch_too_large');
    for (const record of records) {
      const key = `${record.tbl}/${record.id}`;
      if (this.unknownTables.has(record.tbl)) throw new CoupleError('bad_table', key);
      if (this.refuse.has(key) || !Number.isFinite(Date.parse(record.updated_at))) throw new CoupleError('bad_record', key);
    }
    await this.onPush?.(me, records);
    this.pushes.push({ by: me, records: structuredClone(records) });
    let applied = 0;
    for (const record of records) {
      const key = `${record.tbl}/${record.id}`;
      const old = this.records.get(key);
      if (old) {
        if (Date.parse(old.updated_at) >= Date.parse(record.updated_at)) continue;
        if (!this.canSee(me, old)) continue;
        if (record.tbl === 'answers' && old.data.member_id !== me) continue;
        if (record.tbl === 'notes' && !record.deleted && old.data.from_member != null && old.data.from_member !== me) continue;
      }
      if (!record.deleted && record.tbl === 'answers' && record.data.member_id !== me) continue;
      if (!record.deleted && record.tbl === 'notes' && record.data.from_member !== me) continue;
      const source = old?.data ?? record.data ?? {};
      const data = record.deleted ? Object.fromEntries(Object.entries(source).filter(([column, value]) => TOMB_KEYS.includes(column) && typeof value === 'string')) : structuredClone(record.data);
      this.records.set(key, { tbl: record.tbl, id: record.id, data, updated_at: record.updated_at, updated_by: me, deleted: record.deleted, serverMs: this.tick() });
      applied += 1;
      if (!record.deleted && record.tbl === 'answers') {
        // My answer reveals the partner's answers of the same gate: bumped past their cursor... and mine.
        for (const other of this.records.values()) {
          if (other.tbl === 'answers' && !other.deleted && other.data.gate === record.data.gate && other.data.member_id !== me) other.serverMs = this.tick();
        }
      }
    }
    return applied;
  }

  async pull(me: string, cursor: PullCursor, limit: number): Promise<PulledRecord[]> {
    if (!this.members.has(me)) throw new CoupleError('not_member');
    const since = cursor.since === null ? -Infinity : Date.parse(cursor.since);
    const after = (row: Stored) =>
      row.serverMs > since || (row.serverMs === since && (row.tbl > cursor.afterTbl || (row.tbl === cursor.afterTbl && row.id > cursor.afterId)));
    return [...this.records.values()]
      .filter((row) => after(row) && this.canSee(me, row))
      .sort((a, b) => a.serverMs - b.serverMs || a.tbl.localeCompare(b.tbl) || a.id.localeCompare(b.id))
      .slice(0, limit)
      .map((row) => ({
        tbl: row.tbl,
        id: row.id,
        data: structuredClone(row.data),
        // As PostgREST prints a timestamptz.
        updated_at: new Date(row.updated_at).toISOString().replace('Z', '+00:00'),
        updated_by: row.updated_by,
        deleted: row.deleted,
        server_at: new Date(row.serverMs).toISOString(),
      }));
  }

  /** The server as one member's phone sees it. */
  as(me: string): Pick<CoupleServer, 'push' | 'pull'> {
    return { push: (records) => this.push(me, records), pull: (cursor, limit) => this.pull(me, cursor, limit) };
  }
}
