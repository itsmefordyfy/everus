import { describe, expect, test } from '@jest/globals';

import { groupPins, isValidCoordinate, mapCounts, MIN_DELTA, pinCountBucket, pinsFrom, regionFor } from './memory-map';
import { summary } from './test-data';

const pin = (id: string, day: string, lat: number, lng: number) => ({ memory: summary(id, day), lat, lng });

describe('isValidCoordinate', () => {
  test('accepts real places and refuses nulls, NaN, out of range and null island', () => {
    expect(isValidCoordinate(14.6, 121)).toBe(true);
    expect(isValidCoordinate(null, 121)).toBe(false);
    expect(isValidCoordinate(14.6, null)).toBe(false);
    expect(isValidCoordinate(Number.NaN, 1)).toBe(false);
    expect(isValidCoordinate(91, 0)).toBe(false);
    expect(isValidCoordinate(0, 181)).toBe(false);
    expect(isValidCoordinate(0, 0)).toBe(false);
  });
});

describe('pinsFrom', () => {
  test('pairs summaries with coordinates and counts the rest as unlocated', () => {
    const memories = [summary('a', '2026-01-01'), summary('b', '2026-01-02'), summary('c', '2026-01-03'), summary('d', '2026-01-04')];
    const { pins, unlocated, unplaced } = pinsFrom(memories, [
      { id: 'a', lat: 14.6, lng: 121 },
      { id: 'b', lat: null, lng: null },
      { id: 'c', lat: 0, lng: 0 },
    ]);
    expect(pins.map((p) => p.memory.id)).toEqual(['a']);
    expect(unlocated).toBe(3);
    // The memories themselves, so the List view can show every one of them, pinned or not.
    expect(unplaced.map((m) => m.id)).toEqual(['b', 'c', 'd']);
  });
});

describe('groupPins', () => {
  test('groups pins in the same 0.01 degree cell and keeps far ones apart', () => {
    const groups = groupPins([pin('a', '2026-01-01', 14.6001, 121.0002), pin('b', '2026-03-01', 14.6049, 120.9961), pin('c', '2026-02-01', 10.3, 123.9)]);
    expect(groups).toHaveLength(2);
    const near = groups.find((g) => g.memories.length === 2);
    expect(near?.memories.map((m) => m.id)).toEqual(['b', 'a']); // newest first
    expect(near?.lat).toBeCloseTo(14.6025, 4);
  });
  test('groups come out newest first and an empty list gives none', () => {
    expect(groupPins([])).toEqual([]);
    const groups = groupPins([pin('old', '2020-01-01', 1.5, 100.5), pin('new', '2026-01-01', 40.7, -74)]);
    expect(groups.map((g) => g.memories[0].id)).toEqual(['new', 'old']);
  });
  test('negative coordinates group by the same cell', () => {
    expect(groupPins([pin('a', '2026-01-01', -33.8688, 151.2093), pin('b', '2026-01-02', -33.8651, 151.2099)])).toHaveLength(1);
  });
});

describe('regionFor', () => {
  test('no points, no region', () => {
    expect(regionFor([])).toBeNull();
  });
  test('one point gets the minimum zoom around it', () => {
    const region = regionFor([{ lat: 14.6, lng: 121 }]);
    expect(region).toMatchObject({ latitude: 14.6, longitude: 121, latitudeDelta: MIN_DELTA, longitudeDelta: MIN_DELTA });
  });
  test('several points are framed with space around them', () => {
    const region = regionFor([
      { lat: 10, lng: 120 },
      { lat: 14, lng: 124 },
    ]);
    expect(region?.latitude).toBeCloseTo(12);
    expect(region?.longitude).toBeCloseTo(122);
    expect(region?.latitudeDelta).toBeGreaterThan(4);
    expect(region?.longitudeDelta).toBeGreaterThan(4);
  });
  test('points either side of the antimeridian are framed the short way', () => {
    const region = regionFor([
      { lat: -17, lng: 179 },
      { lat: -17.5, lng: -179 },
    ]);
    expect(Math.abs(region?.longitude ?? 0)).toBeGreaterThan(178);
    expect(region?.longitudeDelta).toBeLessThan(10);
  });
  test('far apart pins never exceed the world', () => {
    const region = regionFor([
      { lat: -80, lng: -170 },
      { lat: 80, lng: 10 },
    ]);
    expect(region?.latitudeDelta).toBeLessThanOrEqual(160);
    expect(region?.longitudeDelta).toBeLessThanOrEqual(350);
  });
});

describe('pinCountBucket and mapCounts', () => {
  test('buckets are generic', () => {
    expect([0, 1, 5, 6, 20, 21, 500].map(pinCountBucket)).toEqual(['none', '1-5', '1-5', '6-20', '6-20', '21+', '21+']);
  });
  test('counts memories, places and the unlocated', () => {
    const groups = groupPins([pin('a', '2026-01-01', 14.6, 121), pin('b', '2026-01-02', 14.6, 121), pin('c', '2026-01-03', 10, 10)]);
    expect(mapCounts(groups, 8)).toEqual({ memories: 3, places: 2, unlocated: 8 });
  });
});
