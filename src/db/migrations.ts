import type { SQLiteDatabase } from 'expo-sqlite';

/** A step is SQL, or code when it has to look at the database first (SQLite has no `ADD COLUMN IF NOT EXISTS`). */
export type Migration = string | ((db: SQLiteDatabase) => Promise<void>);

/**
 * Everything EverUs keeps on this phone, which is the source of truth. **Append-only:** a migration
 * that has run anywhere (a dev install included) is never edited; a change is a new entry at the end.
 *
 * Rules every table follows:
 * - Synced tables (`db/sync-tables.ts`) have `id TEXT PRIMARY KEY, created_at, updated_at, updated_by,
 *   deleted_at`. Deletes are soft (`deleted_at` set, `db/write.ts`), so a deletion syncs like any edit
 *   and an older copy can't bring the row back. Reads skip `deleted_at IS NOT NULL` (`db/read.ts`).
 * - No foreign keys or unique indexes on synced tables: rows arrive from the partner in any order, and
 *   a pulled row that broke a constraint would abort the whole sync. Rows that must be unique per
 *   person use composite ids (`<gate>:<memberId>`) instead.
 * - Days are local `YYYY-MM-DD`, timestamps ISO strings, booleans INTEGER 0/1, money INTEGER cents
 *   with an ISO currency code, JSON as TEXT.
 * - Local media columns hold `documents://` URIs; `*_remote_path` is the file's path in the couple's
 *   storage bucket once uploaded (`SYNCED_TABLES` lists both).
 */
export const MIGRATIONS: readonly Migration[] = [
  // v1 — the whole first schema
  `
  CREATE TABLE couple_profile (
    id TEXT PRIMARY KEY NOT NULL,
    start_date TEXT,
    couple_title TEXT,
    cover_photo TEXT,
    cover_photo_remote_path TEXT,
    theme TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );

  CREATE TABLE people (
    id TEXT PRIMARY KEY NOT NULL,
    display_name TEXT NOT NULL,
    nickname TEXT,
    birthday TEXT,
    photo TEXT,
    photo_remote_path TEXT,
    love_language TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );

  CREATE TABLE milestones (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    kind TEXT NOT NULL,
    repeats_yearly INTEGER NOT NULL DEFAULT 0,
    remind_days_before INTEGER,
    icon TEXT,
    note TEXT,
    memory_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_milestones_date ON milestones(date);

  CREATE TABLE memories (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    caption TEXT,
    happened_on TEXT NOT NULL,
    place_name TEXT,
    lat REAL,
    lng REAL,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    milestone_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_memories_happened_on ON memories(happened_on);
  CREATE INDEX idx_memories_milestone ON memories(milestone_id);

  CREATE TABLE memory_media (
    id TEXT PRIMARY KEY NOT NULL,
    memory_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    uri TEXT,
    remote_path TEXT,
    thumb_uri TEXT,
    thumb_remote_path TEXT,
    width INTEGER,
    height INTEGER,
    duration_ms INTEGER,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_memory_media_memory ON memory_media(memory_id, position);

  CREATE TABLE albums (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    cover_memory_id TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );

  CREATE TABLE album_memories (
    id TEXT PRIMARY KEY NOT NULL,
    album_id TEXT NOT NULL,
    memory_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_album_memories_album ON album_memories(album_id);
  CREATE INDEX idx_album_memories_memory ON album_memories(memory_id);

  CREATE TABLE answers (
    id TEXT PRIMARY KEY NOT NULL,
    gate TEXT NOT NULL,
    kind TEXT NOT NULL,
    prompt_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    value TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_answers_gate ON answers(gate);
  CREATE INDEX idx_answers_kind ON answers(kind, created_at);

  CREATE TABLE answer_reactions (
    id TEXT PRIMARY KEY NOT NULL,
    gate TEXT NOT NULL,
    member_id TEXT NOT NULL,
    emoji TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_answer_reactions_gate ON answer_reactions(gate);

  CREATE TABLE challenge_runs (
    id TEXT PRIMARY KEY NOT NULL,
    challenge_id TEXT NOT NULL,
    started_on TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_challenge_runs_status ON challenge_runs(status);

  CREATE TABLE challenge_days (
    id TEXT PRIMARY KEY NOT NULL,
    run_id TEXT NOT NULL,
    day INTEGER NOT NULL,
    member_id TEXT NOT NULL,
    done_at TEXT,
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_challenge_days_run ON challenge_days(run_id, day);

  CREATE TABLE plans (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    notes TEXT,
    budget_cents INTEGER,
    currency TEXT,
    status TEXT NOT NULL DEFAULT 'idea',
    planned_for TEXT,
    place_name TEXT,
    link TEXT,
    memory_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_plans_planned_for ON plans(planned_for);
  CREATE INDEX idx_plans_kind_status ON plans(kind, status);

  CREATE TABLE plan_votes (
    id TEXT PRIMARY KEY NOT NULL,
    plan_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    vote TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_plan_votes_plan ON plan_votes(plan_id);

  CREATE TABLE notes (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    body TEXT,
    media TEXT,
    media_remote_path TEXT,
    deliver_at TEXT,
    to_member TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_notes_deliver_at ON notes(deliver_at);
  CREATE INDEX idx_notes_created_at ON notes(created_at);

  CREATE TABLE note_reads (
    id TEXT PRIMARY KEY NOT NULL,
    note_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    read_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_note_reads_note ON note_reads(note_id);

  CREATE TABLE note_reactions (
    id TEXT PRIMARY KEY NOT NULL,
    note_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    emoji TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_note_reactions_note ON note_reactions(note_id);

  CREATE TABLE capsules (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    condition TEXT,
    unlock_at TEXT,
    for_member TEXT,
    cover TEXT,
    cover_remote_path TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_capsules_unlock_at ON capsules(unlock_at);

  CREATE TABLE capsule_items (
    id TEXT PRIMARY KEY NOT NULL,
    capsule_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    body TEXT,
    media TEXT,
    media_remote_path TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_capsule_items_capsule ON capsule_items(capsule_id);

  CREATE TABLE capsule_opens (
    id TEXT PRIMARY KEY NOT NULL,
    capsule_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    opened_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_capsule_opens_capsule ON capsule_opens(capsule_id);

  -- This phone only (never synced, never seen by the partner).

  CREATE TABLE journal_entries (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    title TEXT,
    body TEXT,
    mood INTEGER,
    prompt_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_journal_entries_kind ON journal_entries(kind, created_at);

  CREATE TABLE moods (
    id TEXT PRIMARY KEY NOT NULL,
    date TEXT NOT NULL,
    mood INTEGER NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_moods_date ON moods(date);

  CREATE TABLE ai_chats (
    id TEXT PRIMARY KEY NOT NULL,
    mode TEXT NOT NULL,
    title TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE ai_messages (
    id TEXT PRIMARY KEY NOT NULL,
    chat_id TEXT NOT NULL,
    role TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_ai_messages_chat ON ai_messages(chat_id, created_at);

  -- Sync bookkeeping (this phone only).

  CREATE TABLE sync_outbox (
    tbl TEXT NOT NULL,
    id TEXT NOT NULL,
    queued_at TEXT NOT NULL,
    PRIMARY KEY (tbl, id)
  );

  CREATE TABLE sync_state (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT
  );

  CREATE TABLE sync_conflicts (
    id TEXT PRIMARY KEY NOT NULL,
    tbl TEXT NOT NULL,
    row_id TEXT NOT NULL,
    mine TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_sync_conflicts_row ON sync_conflicts(tbl, row_id);
  `,

  // v2 — who created a memory or a plan ("Added by", Home's "partner added" nudges). Set on insert by `db/write.ts`
  // and synced with the row. Rows made before this keep their last editor as the best guess (the same on both phones,
  // so the backfill can't disagree); the backfill queues nothing, so it never overwrites the partner's value.
  `
  ALTER TABLE memories ADD COLUMN created_by TEXT;
  ALTER TABLE plans ADD COLUMN created_by TEXT;
  UPDATE memories SET created_by = updated_by WHERE created_by IS NULL;
  UPDATE plans SET created_by = updated_by WHERE created_by IS NULL;
  `,

  // v3 — Shared / Only me (owner, 2026-11-23). `shared` is 1 for everything that already exists, so nothing the partner has
  // goes away; 0 keeps a memory, milestone, plan or album on this phone only (the sync engine never sends it, and turns a
  // formerly shared one into a deletion on the partner's phone). Milestones and albums also learn who made them
  // (`created_by`, as memories and plans have since v2): only the maker may change the choice. The backfill queues nothing.
  `
  ALTER TABLE memories ADD COLUMN shared INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE milestones ADD COLUMN shared INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE plans ADD COLUMN shared INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE albums ADD COLUMN shared INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE milestones ADD COLUMN created_by TEXT;
  ALTER TABLE albums ADD COLUMN created_by TEXT;
  UPDATE milestones SET created_by = updated_by WHERE created_by IS NULL;
  UPDATE albums SET created_by = updated_by WHERE created_by IS NULL;
  `,

  // v4 — Money (owner, 2026-11-23): budgets (a monthly one that repeats each calendar month, or a trip with start and end
  // days), the expenses logged against them, savings accounts (goals) and their deposits and withdrawals. Money is whole
  // minor units like `plans.budget_cents`. Budgets and savings accounts carry the Shared / Only me flag and a maker; their
  // entries follow them (see PRIVACY_CHILDREN). Deletes are soft (`deleted_at`), so no triggers.
  `
  CREATE TABLE budgets (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    currency TEXT NOT NULL,
    period TEXT NOT NULL,
    start_date TEXT,
    end_date TEXT,
    category TEXT,
    plan_id TEXT,
    note TEXT,
    shared INTEGER NOT NULL DEFAULT 1,
    created_by TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_budgets_period ON budgets(period, start_date);

  CREATE TABLE budget_entries (
    id TEXT PRIMARY KEY NOT NULL,
    budget_id TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    note TEXT,
    spent_on TEXT NOT NULL,
    category TEXT,
    paid_by TEXT,
    memory_id TEXT,
    plan_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_budget_entries_budget ON budget_entries(budget_id, spent_on);

  CREATE TABLE savings_accounts (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    target_cents INTEGER,
    currency TEXT NOT NULL,
    target_date TEXT,
    note TEXT,
    shared INTEGER NOT NULL DEFAULT 1,
    created_by TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );

  CREATE TABLE savings_entries (
    id TEXT PRIMARY KEY NOT NULL,
    account_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    made_on TEXT NOT NULL,
    made_by TEXT,
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_savings_entries_account ON savings_entries(account_id, made_on);
  `,

  // v5 — Expenses without a budget (owner, 2026-11-23: "track expenses or date expenses"; recorded by hand, no Apple Pay or
  // Google Pay import). `budget_entries` is every expense: `budget_id` becomes optional (SQLite can't drop NOT NULL, so the
  // table is rebuilt with its rows), and an expense with no budget carries its own `currency`, Shared / Only me flag and
  // maker (one inside a budget follows the budget, as before). An older app on the partner's phone skips a row it can't
  // take (no budget) and moves on, so the pull cursor is reset here: this phone pulls everything once more after the
  // update and keeps whatever is newer.
  `
  CREATE TABLE budget_entries_v5 (
    id TEXT PRIMARY KEY NOT NULL,
    budget_id TEXT,
    amount_cents INTEGER NOT NULL,
    currency TEXT,
    note TEXT,
    spent_on TEXT NOT NULL,
    category TEXT,
    paid_by TEXT,
    memory_id TEXT,
    plan_id TEXT,
    shared INTEGER NOT NULL DEFAULT 1,
    created_by TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  INSERT INTO budget_entries_v5 (id, budget_id, amount_cents, note, spent_on, category, paid_by, memory_id, plan_id, created_by, created_at, updated_at, updated_by, deleted_at)
    SELECT id, budget_id, amount_cents, note, spent_on, category, paid_by, memory_id, plan_id, updated_by, created_at, updated_at, updated_by, deleted_at FROM budget_entries;
  DROP TABLE budget_entries;
  ALTER TABLE budget_entries_v5 RENAME TO budget_entries;
  CREATE INDEX idx_budget_entries_budget ON budget_entries(budget_id, spent_on);
  CREATE INDEX idx_budget_entries_spent ON budget_entries(spent_on);
  CREATE INDEX idx_budget_entries_plan ON budget_entries(plan_id);
  DELETE FROM sync_state WHERE key = 'cursor';
  `,

  // v6 — Letter themes (owner, 2026-11-23: "allow users to add background themes like heart, sky"): the stationery a
  // note was written on (`features/notes/lib/themes.ts`; null is plain paper). It syncs as part of the note's row (the
  // server keeps rows as JSON, no new SQL), and an older app simply doesn't show it.
  `
  ALTER TABLE notes ADD COLUMN theme TEXT;
  `,

  // v7 — who is in a memory's photos (owner's photo-metadata idea, 2026-11-23). Relative to who added the memory
  // (`created_by`), never a member id, so it stays right when a phone reconnects and its member id changes:
  // 'creator' (the one who added it), 'other' (their partner) or 'both'; null is "not said". Syncs as part of the
  // memory's row (the server keeps rows as JSON, no new SQL), and an older app simply doesn't show it.
  `
  ALTER TABLE memories ADD COLUMN who TEXT;
  `,

  // v8 — Long distance (owner's request, 2026-11-23: features for couples in a long-distance relationship). An optional
  // "We're apart" mode on the couple's shared profile row (`apart`, the day the current stretch apart began, the next
  // time they will be together and a note for it) and, on each person's own row, the city they're in and the time zone
  // their phone is in, so the partner can see their clock. They sync as part of those rows (the server keeps rows as
  // JSON, no new SQL), and an older app simply doesn't show them.
  `
  ALTER TABLE couple_profile ADD COLUMN apart INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE couple_profile ADD COLUMN apart_since TEXT;
  ALTER TABLE couple_profile ADD COLUMN next_visit TEXT;
  ALTER TABLE couple_profile ADD COLUMN next_visit_note TEXT;
  ALTER TABLE people ADD COLUMN city TEXT;
  ALTER TABLE people ADD COLUMN time_zone TEXT;
  `,

  // v9 — a photo as a note's stationery (owner, 2026-11-23: "let the user put a background on the photo"): the picture
  // behind the letter, kept like the note's own attachment (`bg_media` is the local file, `bg_media_remote_path` its
  // place in the couple's bucket). Syncs as part of the note's row, no new SQL; an older app just shows plain paper.
  `
  ALTER TABLE notes ADD COLUMN bg_media TEXT;
  ALTER TABLE notes ADD COLUMN bg_media_remote_path TEXT;
  `,

  // v10 — one photo on a milestone (owner, 2026-11-24: "give an option to upload a photo in a milestone, but only one"): the
  // local file (`photo`, a `documents://` URI) and its place in the couple's bucket (`photo_remote_path`). Syncs as part of the
  // milestone's row, no new SQL; an older app just shows no picture.
  `
  ALTER TABLE milestones ADD COLUMN photo TEXT;
  ALTER TABLE milestones ADD COLUMN photo_remote_path TEXT;
  `,

  // v11 — the look of a letter's sealed envelope (owner's list, 2026-11-25; EverUs Pro `seal_styles`): the wax seal's colour, a
  // one or two letter monogram and the paper, as one small versioned JSON text (`features/notes/lib/envelope-style.ts`), so the
  // sender's choice travels with the note and the receiver sees it. Null (a Free sender, or the default look) is never written
  // or sent. Syncs as part of the note's row, no new SQL (the server keeps rows as JSON); an older app ignores the column and
  // draws the default envelope.
  `
  ALTER TABLE notes ADD COLUMN envelope TEXT;
  `,

  // v12 — the Visit planner (owner's list, 2026-11-25; EverUs Pro `visit_planner`): the trips a long-distance couple plans
  // together. A synced table of its own (the server keeps rows as JSON; `everus_push` only needs the name allowed, see
  // supabase/migrations/20261125100000_everus_visit_plans.sql). `traveler` is relative to `created_by` ('creator' | 'other' |
  // 'both'), never a member id, so it stays right when a phone reconnects. Dates are `YYYY-MM-DD`, the cost is integer cents in
  // `currency`, and the flight, cost label and note are free text the form limits. An older app ignores the table.
  `
  CREATE TABLE visit_plans (
    id TEXT PRIMARY KEY NOT NULL,
    starts_on TEXT NOT NULL,
    ends_on TEXT,
    traveler TEXT NOT NULL DEFAULT 'creator',
    from_place TEXT,
    to_place TEXT,
    flight_notes TEXT,
    cost_cents INTEGER,
    currency TEXT,
    cost_label TEXT,
    note TEXT,
    booked INTEGER NOT NULL DEFAULT 0,
    created_by TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT,
    deleted_at TEXT
  );
  CREATE INDEX idx_visit_plans_starts ON visit_plans(starts_on);
  `,

  // v13 — the heart lamp's look is the couple's, not one phone's (owner, 2026-11-25: when one of them changes the look of the
  // lamp it should change for the partner too): the colour and the heartbeat rhythm live on the shared profile row and sync
  // with it (the server keeps rows as JSON, no new SQL); an older app ignores them and keeps its own phone-only choice.
  `
  ALTER TABLE couple_profile ADD COLUMN lamp_colour TEXT;
  ALTER TABLE couple_profile ADD COLUMN lamp_rhythm TEXT;
  `,

  // v14 — where a milestone's photo was taken (owner, 2026-11-25: save the longitude and latitude from a photo so places are
  // accurate): read from the picked photo's EXIF and kept on the milestone's row, synced with it (the server keeps rows as
  // JSON, no new SQL). An older app ignores them.
  `
  ALTER TABLE milestones ADD COLUMN lat REAL;
  ALTER TABLE milestones ADD COLUMN lng REAL;
  `,
];

/** Brings `db` up to the latest schema, one migration per transaction, counted by `PRAGMA user_version`. */
export async function migrateDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  while (version < MIGRATIONS.length) {
    const migration = MIGRATIONS[version];
    await db.withTransactionAsync(async () => {
      if (typeof migration === 'string') await db.execAsync(migration);
      else await migration(db);
    });
    version += 1;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}
