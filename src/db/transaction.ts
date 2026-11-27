import type { SQLiteDatabase } from 'expo-sqlite';

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs `task` in a transaction, one at a time. All code shares a single connection, and SQLite
 * rejects a BEGIN while another transaction is open, which would silently drop one of two
 * overlapping writes. Queuing makes them wait instead.
 *
 * Never call `writeRow` / `removeRow` (or anything else that queues) from inside `task`: it would
 * wait for this transaction to end, which waits for it. Inside a transaction use the `*InTransaction`
 * forms from `db/write.ts`.
 */
export function runInTransaction(db: SQLiteDatabase, task: () => Promise<void>): Promise<void> {
  const run = queue.then(() => db.withTransactionAsync(task));
  // Keep the queue alive after a failure; the caller still sees the error.
  queue = run.catch(() => undefined);
  return run;
}

/** Runs `task` alone in the same queue as every write, without a transaction (for work that must ATTACH or VACUUM first). */
export function runExclusively<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}
