import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';

import { readCapsule, readCapsuleSet, readUnlockContext } from '../api/capsules';

export function useOpenWhenLetters() {
  return useDbQuery(queryKeys.capsules('open_when'), (db) => readCapsuleSet(db, 'open_when'));
}

export function useTimeCapsules() {
  return useDbQuery(queryKeys.capsules('capsule'), (db) => readCapsuleSet(db, 'capsule'));
}

export function useCapsule(id: string) {
  return useDbQuery(queryKeys.capsule(id), (db) => readCapsule(db, id));
}

export function useUnlockContext() {
  return useDbQuery(queryKeys.table('capsules', 'unlock-context'), readUnlockContext);
}
