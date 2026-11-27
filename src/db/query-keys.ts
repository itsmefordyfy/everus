/**
 * Query keys for local reads, in one place so screens that read the same data share a cache entry.
 * Every local query is refetched after any write (`notifyDataChanged`), so keys only need to identify
 * the read, not its dependencies. A feature adds its keys here.
 */
export const queryKeys = {
  /** Any read not listed below: `queryKeys.table('memories', filter)`. */
  table: (name: string, ...args: unknown[]) => ['table', name, ...args] as const,

  coupleProfile: ['couple-profile'] as const,
  people: ['people'] as const,
  person: (id: string) => ['person', id] as const,

  milestones: ['milestones'] as const,
  milestone: (id: string) => ['milestone', id] as const,
  upcomingMilestones: (today: string) => ['upcoming-milestones', today] as const,

  memories: (filter?: unknown) => ['memories', filter ?? null] as const,
  memory: (id: string) => ['memory', id] as const,
  memoryMedia: (memoryId: string) => ['memory-media', memoryId] as const,
  recentMemories: (limit: number) => ['recent-memories', limit] as const,
  favoriteMemories: ['favorite-memories'] as const,
  searchMemories: (query: string) => ['search-memories', query] as const,
  memoryCount: ['memory-count'] as const,
  albums: ['albums'] as const,
  album: (id: string) => ['album', id] as const,
  albumMemories: (albumId: string) => ['album-memories', albumId] as const,

  answers: (gate: string) => ['answers', gate] as const,
  answersOfKind: (kind: string) => ['answers-of-kind', kind] as const,
  answerReactions: (gate: string) => ['answer-reactions', gate] as const,
  challengeRuns: ['challenge-runs'] as const,
  challengeRun: (id: string) => ['challenge-run', id] as const,
  challengeDays: (runId: string) => ['challenge-days', runId] as const,

  plans: (kind?: string) => ['plans', kind ?? null] as const,
  plan: (id: string) => ['plan', id] as const,
  planVotes: (planId: string) => ['plan-votes', planId] as const,
  plansInMonth: (month: string) => ['plans-in-month', month] as const,
  upcomingPlans: (today: string) => ['upcoming-plans', today] as const,

  notes: ['notes'] as const,
  note: (id: string) => ['note', id] as const,
  noteReads: (noteId: string) => ['note-reads', noteId] as const,
  noteReactions: (noteId: string) => ['note-reactions', noteId] as const,
  capsules: (kind?: string) => ['capsules', kind ?? null] as const,
  capsule: (id: string) => ['capsule', id] as const,
  capsuleItems: (capsuleId: string) => ['capsule-items', capsuleId] as const,
  capsuleOpens: (capsuleId: string) => ['capsule-opens', capsuleId] as const,

  journal: (kind?: string) => ['journal', kind ?? null] as const,
  journalEntry: (id: string) => ['journal-entry', id] as const,
  moods: (from: string, to: string) => ['moods', from, to] as const,
  aiChats: ['ai-chats'] as const,
  aiMessages: (chatId: string) => ['ai-messages', chatId] as const,

  syncConflicts: ['sync-conflicts'] as const,
  syncConflict: (table: string, rowId: string) => ['sync-conflict', table, rowId] as const,
  outboxCount: ['outbox-count'] as const,
};
