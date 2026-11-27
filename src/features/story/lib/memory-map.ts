import type { MemorySummary } from './types';

/**
 * The memory map's pure rules: which memories can be pinned, how close pins are grouped, where the map first looks,
 * and the counts shown above it. Coordinates are the memory's stored `lat` / `lng` (rounded to about 100 m when they
 * were read from a photo); nothing here knows about a map library or the device's location.
 */

/** A memory with a usable place on the map. */
export type MemoryPin = { memory: MemorySummary; lat: number; lng: number };

/** A live memory row's coordinates as read from SQLite (either may be null). */
export type MemoryCoordinates = { id: string; lat: number | null; lng: number | null };

export type PinGroup = {
  /** Stable key: the grid cell the members fall in. */
  key: string;
  /** The middle of the members (their mean), where the pin is drawn. */
  lat: number;
  lng: number;
  /** Newest memory first. */
  memories: MemorySummary[];
};

export type MapRegion = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };

/** Decimal places of the grouping grid: 2 is about 1.1 km, so one neighbourhood or town centre is one pin. */
export const GROUP_PRECISION = 2;
/** The least the map shows around a single place (about a neighbourhood), in degrees. */
export const MIN_DELTA = 0.02;
/** Space around the outermost pins, as a share of the span. */
const PADDING = 1.4;
/** The most the map is ever zoomed out to when pins are far apart (the whole world, roughly). */
const MAX_LAT_DELTA = 160;
const MAX_LNG_DELTA = 350;

export function isValidCoordinate(lat: number | null | undefined, lng: number | null | undefined): lat is number {
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
}

/** Joins summaries to their coordinates: the pins, and the memories with no place yet (and how many). */
export function pinsFrom(memories: readonly MemorySummary[], coordinates: readonly MemoryCoordinates[]): { pins: MemoryPin[]; unlocated: number; unplaced: MemorySummary[] } {
  const at = new Map(coordinates.map((row) => [row.id, row]));
  const pins: MemoryPin[] = [];
  const unplaced: MemorySummary[] = [];
  for (const memory of memories) {
    const row = at.get(memory.id);
    if (row && isValidCoordinate(row.lat, row.lng)) pins.push({ memory, lat: row.lat as number, lng: row.lng as number });
    else unplaced.push(memory);
  }
  // The memories themselves too, so the list can show every one of them, pinned or not.
  return { pins, unlocated: unplaced.length, unplaced };
}

const cell = (value: number, precision: number) => Math.round(value * 10 ** precision);

const newestFirst = (a: MemorySummary, b: MemorySummary) => b.happenedOn.localeCompare(a.happenedOn) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

/** Pins that fall in the same grid cell become one group; groups come out newest first (by their newest memory). */
export function groupPins(pins: readonly MemoryPin[], precision: number = GROUP_PRECISION): PinGroup[] {
  const cells = new Map<string, MemoryPin[]>();
  for (const pin of pins) {
    const key = `${cell(pin.lat, precision)},${cell(pin.lng, precision)}`;
    const list = cells.get(key);
    if (list) list.push(pin);
    else cells.set(key, [pin]);
  }
  const groups = [...cells].map(([key, members]): PinGroup => {
    const lat = members.reduce((sum, pin) => sum + pin.lat, 0) / members.length;
    const lng = members.reduce((sum, pin) => sum + pin.lng, 0) / members.length;
    return { key, lat, lng, memories: members.map((pin) => pin.memory).sort(newestFirst) };
  });
  return groups.sort((a, b) => newestFirst(a.memories[0], b.memories[0]));
}

/**
 * The region that frames every point: a bit of space around them, never tighter than `MIN_DELTA` (one place is a
 * neighbourhood, not a rooftop). Null for no points. Points on both sides of the 180th meridian are framed the long way
 * round only when that is shorter (a trip across the Pacific).
 */
export function regionFor(points: readonly { lat: number; lng: number }[]): MapRegion | null {
  if (points.length === 0) return null;
  const lats = points.map((point) => point.lat);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);

  const lngs = points.map((point) => point.lng).sort((a, b) => a - b);
  // The widest empty gap between neighbours (and across the antimeridian) is left out: the pins sit on the rest.
  let gapStart = lngs[lngs.length - 1];
  let gapSize = lngs[0] + 360 - lngs[lngs.length - 1];
  for (let i = 1; i < lngs.length; i += 1) {
    const gap = lngs[i] - lngs[i - 1];
    if (gap > gapSize) {
      gapSize = gap;
      gapStart = lngs[i - 1];
    }
  }
  const lngSpan = 360 - gapSize;
  const start = gapStart + gapSize; // the western edge of the pins
  const centerLng = wrapLng(start + lngSpan / 2);

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: centerLng,
    latitudeDelta: Math.min(MAX_LAT_DELTA, Math.max(MIN_DELTA, (maxLat - minLat) * PADDING)),
    longitudeDelta: Math.min(MAX_LNG_DELTA, Math.max(MIN_DELTA, lngSpan * PADDING)),
  };
}

function wrapLng(value: number): number {
  let lng = value;
  while (lng > 180) lng -= 360;
  while (lng < -180) lng += 360;
  return lng;
}

export type PinCountBucket = 'none' | '1-5' | '6-20' | '21+';

/** The generic size of the map for analytics: how many memories are pinned, never where. */
export function pinCountBucket(count: number): PinCountBucket {
  if (count <= 0) return 'none';
  if (count <= 5) return '1-5';
  if (count <= 20) return '6-20';
  return '21+';
}

export type MapCounts = { memories: number; places: number; unlocated: number };

export function mapCounts(groups: readonly PinGroup[], unlocated: number): MapCounts {
  return { memories: groups.reduce((sum, group) => sum + group.memories.length, 0), places: groups.length, unlocated };
}
