import { useEffect, useRef } from 'react';

import { writeRows } from '@/db/write';
import { locateThePlace } from '@/lib/forward-geocode';
import { kvGet, kvSetJson } from '@/lib/kv';
import { roundCoordinate } from '@/lib/photo-metadata';

import { isValidCoordinate } from '../lib/memory-map';
import type { MemorySummary } from '../lib/types';

const TRIED_KEY = 'story:located:v1';
/** The most places looked up each time the map opens: a long history fills in over a few visits, never in one burst. */
const PER_VISIT = 6;

const readTried = (): Record<string, string> => {
  try {
    const raw = kvGet(TRIED_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
};

/**
 * Puts memories that have a place name but no coordinates on the map (owner, 2026-11-25: "we should show all the memories
 * there"): the phone's own geocoder turns the typed name into coordinates, kept on the memory like a photo's. Each memory is
 * tried once per name (a failed or unfound one isn't asked again until its place text changes), a few at a time, and nothing
 * happens offline. Memories with no place text at all can't be pinned: the list shows them.
 */
export function useLocateMemories(unplaced: readonly MemorySummary[] | undefined): void {
  const running = useRef(false);
  useEffect(() => {
    if (!unplaced || running.current) return;
    const tried = readTried();
    const todo = unplaced.filter((memory) => memory.placeName?.trim() && tried[memory.id] !== memory.placeName.trim()).slice(0, PER_VISIT);
    if (todo.length === 0) return;
    running.current = true;
    void (async () => {
      try {
        for (const memory of todo) {
          const name = (memory.placeName as string).trim();
          const found = await locateThePlace(name);
          tried[memory.id] = name;
          if (found && isValidCoordinate(found.lat, found.lng)) {
            await writeRows([{ table: 'memories', row: { id: memory.id, lat: roundCoordinate(found.lat), lng: roundCoordinate(found.lng) } }]);
          }
        }
        kvSetJson(TRIED_KEY, tried);
      } catch {
        // Next visit tries the rest.
      } finally {
        running.current = false;
      }
    })();
  }, [unplaced]);
}
