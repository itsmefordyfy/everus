/**
 * Row shapes of every table in `migrations.ts`, as SQLite returns them: booleans are 0/1, money is
 * integer cents, days `YYYY-MM-DD`, timestamps ISO, JSON columns are strings. Keep in step with the
 * migrations (a new column is a new migration and a new field here).
 */

export type Flag = 0 | 1;

/** Columns every synced table has. */
export type SyncedBase = {
  id: string;
  created_at: string;
  updated_at: string;
  /** Member id of whoever wrote this version. */
  updated_by: string | null;
  /** Set when the row was deleted (soft delete); live reads skip these rows. */
  deleted_at: string | null;
};

/** Columns every local-only user table has. */
export type LocalBase = { id: string; created_at: string; updated_at: string };

export type MilestoneKind = 'first_date' | 'anniversary' | 'engagement' | 'wedding' | 'birthday' | 'moved_in' | 'custom';
export type MediaKind = 'photo' | 'video';
export type AnswerKind = 'daily' | 'this_or_that' | 'quiz' | 'checkin';
export type ChallengeStatus = 'active' | 'done' | 'stopped';
export type PlanKind = 'date_idea' | 'wishlist' | 'bucket' | 'travel' | 'goal';
export type PlanStatus = 'idea' | 'planned' | 'done' | 'skipped';
export type PlanVote = 'love' | 'maybe' | 'no';
export type NoteKind = 'note' | 'good_morning' | 'good_night' | 'photo' | 'voice' | 'pulse';
export type CapsuleKind = 'capsule' | 'open_when';
export type CapsuleItemKind = 'letter' | 'photo' | 'voice';
export type BudgetPeriod = 'monthly' | 'trip';
export type SavingsEntryKind = 'deposit' | 'withdrawal';
/** Who travels, relative to whoever made the plan (`created_by`): they do, their partner does, or both (meeting halfway). */
export type VisitTraveler = 'creator' | 'other' | 'both';
export type JournalKind = 'entry' | 'gratitude' | 'reflection' | 'note';

/** The single row `id = 'profile'` (`COUPLE_PROFILE_ID`). */
export type CoupleProfileRow = SyncedBase & {
  start_date: string | null;
  couple_title: string | null;
  cover_photo: string | null;
  cover_photo_remote_path: string | null;
  theme: string | null;
  /** 1: the couple lives apart and EverUs shows the distance tools (migration v8). */
  apart: Flag;
  /** The last day they were together (the current stretch apart began), `YYYY-MM-DD`. */
  apart_since: string | null;
  /** The day they will next be together. */
  next_visit: string | null;
  /** Where or why ("Manila to Naga", "Christmas at home"). */
  next_visit_note: string | null;
  /** The heart lamp's bulb colour and heartbeat rhythm, shared by both phones (migration v13); null: the default. */
  lamp_colour: string | null;
  lamp_rhythm: string | null;
};
export const COUPLE_PROFILE_ID = 'profile';

/** `id` is the person's member id (`lib/member.ts`). */
export type PersonRow = SyncedBase & {
  display_name: string;
  nickname: string | null;
  birthday: string | null;
  photo: string | null;
  photo_remote_path: string | null;
  love_language: string | null;
  /** The city they're in, in their own words (migration v8). */
  city: string | null;
  /** The IANA time zone their phone is in, kept up to date while the couple is apart. */
  time_zone: string | null;
};

export type MilestoneRow = SyncedBase & {
  title: string;
  date: string;
  kind: MilestoneKind;
  repeats_yearly: Flag;
  remind_days_before: number | null;
  icon: string | null;
  note: string | null;
  memory_id: string | null;
  /** 1: shared with the partner; 0: only on this phone (migration v3). */
  shared: Flag;
  /** Who added it (member id; migration v3). */
  created_by: string | null;
  /** One photo for the milestone (migration v10) and its place in the couple's bucket. */
  photo: string | null;
  photo_remote_path: string | null;
  /** Where the photo was taken (its EXIF GPS, migration v14); null when it carried none. */
  lat: number | null;
  lng: number | null;
};

/** Who is in a memory's photos: the one who added it, their partner, or both. */
export type MemoryWho = 'creator' | 'other' | 'both';

export type MemoryRow = SyncedBase & {
  title: string;
  caption: string | null;
  happened_on: string;
  place_name: string | null;
  lat: number | null;
  lng: number | null;
  is_favorite: Flag;
  milestone_id: string | null;
  /** Who added it (member id; migration v2). Null only for a row synced from an older app: read `updated_by` then. */
  created_by: string | null;
  /** 1: shared with the partner; 0: only on this phone (migration v3). */
  shared: Flag;
  /** Who is in the photos, relative to `created_by` (migration v7); null when not said. */
  who: MemoryWho | null;
};

export type MemoryMediaRow = SyncedBase & {
  memory_id: string;
  kind: MediaKind;
  uri: string | null;
  remote_path: string | null;
  thumb_uri: string | null;
  thumb_remote_path: string | null;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  position: number;
};

export type AlbumRow = SyncedBase & { title: string; cover_memory_id: string | null; position: number; shared: Flag; created_by: string | null };

/** Composite id `<albumId>:<memoryId>`, so adding twice is one row. */
export type AlbumMemoryRow = SyncedBase & { album_id: string; memory_id: string };

/** Composite id `<gate>:<memberId>`; the server shows the partner's only to a member with a row of the same gate. */
export type AnswerRow = SyncedBase & {
  gate: string;
  kind: AnswerKind;
  prompt_id: string;
  member_id: string;
  /** Text, or JSON for structured answers. */
  value: string | null;
};

/** Composite id `<gate>:<memberId>`. */
export type AnswerReactionRow = SyncedBase & { gate: string; member_id: string; emoji: string };

export type ChallengeRunRow = SyncedBase & { challenge_id: string; started_on: string; status: ChallengeStatus };

/** Composite id `<runId>:<day>:<memberId>`. */
export type ChallengeDayRow = SyncedBase & {
  run_id: string;
  day: number;
  member_id: string;
  done_at: string | null;
  note: string | null;
};

export type PlanRow = SyncedBase & {
  kind: PlanKind;
  title: string;
  notes: string | null;
  budget_cents: number | null;
  currency: string | null;
  status: PlanStatus;
  planned_for: string | null;
  place_name: string | null;
  link: string | null;
  memory_id: string | null;
  /** Who added it (member id; migration v2). Null only for a row synced from an older app: read `updated_by` then. */
  created_by: string | null;
  /** 1: shared with the partner; 0: only on this phone (migration v3). */
  shared: Flag;
};

/** Composite id `<planId>:<memberId>`. */
export type PlanVoteRow = SyncedBase & { plan_id: string; member_id: string; vote: PlanVote };

export type NoteRow = SyncedBase & {
  kind: NoteKind;
  body: string | null;
  media: string | null;
  media_remote_path: string | null;
  /** ISO timestamp; a future one is shown to the recipient only from then (enforced by the server). */
  deliver_at: string | null;
  to_member: string | null;
  /** The letter's stationery (`features/notes/lib/themes.ts`); null is plain paper. */
  theme: string | null;
  /** The writer's own photo as the stationery (migration v9), and its place in the couple's bucket. */
  bg_media: string | null;
  bg_media_remote_path: string | null;
  /** The sealed envelope's look (migration v11, `features/notes/lib/envelope-style.ts`): a small versioned JSON text; null is the default envelope. */
  envelope: string | null;
};

/** Composite id `<noteId>:<memberId>`. */
export type NoteReadRow = SyncedBase & { note_id: string; member_id: string; read_at: string };

/** Composite id `<noteId>:<memberId>`. */
export type NoteReactionRow = SyncedBase & { note_id: string; member_id: string; emoji: string };

export type CapsuleRow = SyncedBase & {
  kind: CapsuleKind;
  title: string;
  condition: string | null;
  unlock_at: string | null;
  for_member: string | null;
  cover: string | null;
  cover_remote_path: string | null;
};

export type CapsuleItemRow = SyncedBase & {
  capsule_id: string;
  kind: CapsuleItemKind;
  body: string | null;
  media: string | null;
  media_remote_path: string | null;
};

/** Composite id `<capsuleId>:<memberId>`. */
export type CapsuleOpenRow = SyncedBase & { capsule_id: string; member_id: string; opened_at: string };

/** A budget: `monthly` repeats each calendar month; `trip` runs from `start_date` to `end_date` (migration v4). */
export type BudgetRow = SyncedBase & {
  name: string;
  amount_cents: number;
  currency: string;
  period: BudgetPeriod;
  start_date: string | null;
  end_date: string | null;
  category: string | null;
  plan_id: string | null;
  note: string | null;
  shared: Flag;
  created_by: string | null;
};

/**
 * An expense (migration v5): in a budget (`budget_id`, which supplies its currency and who sees it) or on its own (its own
 * `currency`, `shared` flag and maker). `paid_by` is a member id; `plan_id` ties it to a date or trip.
 */
export type BudgetEntryRow = SyncedBase & {
  budget_id: string | null;
  amount_cents: number;
  currency: string | null;
  shared: Flag;
  created_by: string | null;
  note: string | null;
  spent_on: string;
  category: string | null;
  paid_by: string | null;
  memory_id: string | null;
  plan_id: string | null;
};

export type SavingsAccountRow = SyncedBase & {
  name: string;
  target_cents: number | null;
  currency: string;
  target_date: string | null;
  note: string | null;
  shared: Flag;
  created_by: string | null;
};

/** A deposit or withdrawal; `amount_cents` is always positive, `kind` gives the direction. `made_by` is a member id. */
export type SavingsEntryRow = SyncedBase & {
  account_id: string;
  kind: SavingsEntryKind;
  amount_cents: number;
  made_on: string;
  made_by: string | null;
  note: string | null;
};

/** A planned visit (migration v12, EverUs Pro): when, who travels, where, and what it will cost. */
export type VisitPlanRow = SyncedBase & {
  /** First and last day of the visit, `YYYY-MM-DD`; `ends_on` null is a single day. */
  starts_on: string;
  ends_on: string | null;
  traveler: VisitTraveler;
  from_place: string | null;
  to_place: string | null;
  /** Airline, flight number, times: free text, at most 200 characters. */
  flight_notes: string | null;
  /** A cost estimate in minor units, its currency and what it is for ("flights", "hotel"). */
  cost_cents: number | null;
  currency: string | null;
  cost_label: string | null;
  note: string | null;
  /** 1: booked; 0: still only a plan. */
  booked: Flag;
  /** Who made the plan (member id), which `traveler` is relative to. */
  created_by: string | null;
};

export type JournalEntryRow = LocalBase & {
  kind: JournalKind;
  title: string | null;
  body: string | null;
  mood: number | null;
  prompt_id: string | null;
};

/** `mood` 1–5. */
export type MoodRow = LocalBase & { date: string; mood: number; note: string | null };

export type AiChatRow = LocalBase & { mode: string; title: string | null };

export type AiMessageRow = LocalBase & { chat_id: string; role: 'user' | 'assistant'; body: string };

export type SyncOutboxRow = { tbl: SyncedTable; id: string; queued_at: string };
export type SyncStateRow = { key: string; value: string | null };
/** `mine` is this phone's version of the row (JSON) that a pulled row replaced. */
export type SyncConflictRow = { id: string; tbl: SyncedTable; row_id: string; mine: string; created_at: string };

/** Synced tables and their rows. */
export type SyncedRows = {
  couple_profile: CoupleProfileRow;
  people: PersonRow;
  milestones: MilestoneRow;
  memories: MemoryRow;
  memory_media: MemoryMediaRow;
  albums: AlbumRow;
  album_memories: AlbumMemoryRow;
  answers: AnswerRow;
  answer_reactions: AnswerReactionRow;
  challenge_runs: ChallengeRunRow;
  challenge_days: ChallengeDayRow;
  plans: PlanRow;
  plan_votes: PlanVoteRow;
  budgets: BudgetRow;
  budget_entries: BudgetEntryRow;
  savings_accounts: SavingsAccountRow;
  savings_entries: SavingsEntryRow;
  notes: NoteRow;
  note_reads: NoteReadRow;
  note_reactions: NoteReactionRow;
  capsules: CapsuleRow;
  capsule_items: CapsuleItemRow;
  capsule_opens: CapsuleOpenRow;
  visit_plans: VisitPlanRow;
};

/** This phone's own data (journal, moods, AI history): never synced. */
export type LocalRows = {
  journal_entries: JournalEntryRow;
  moods: MoodRow;
  ai_chats: AiChatRow;
  ai_messages: AiMessageRow;
};

export type SyncedTable = keyof SyncedRows;
export type LocalTable = keyof LocalRows;
/** Every table `writeRow` / `removeRow` accept (sync bookkeeping is written by the sync engine only). */
export type TableName = SyncedTable | LocalTable;
export type RowOf<T extends TableName> = (SyncedRows & LocalRows)[T];

export const LOCAL_TABLES: readonly LocalTable[] = ['journal_entries', 'moods', 'ai_chats', 'ai_messages'];
