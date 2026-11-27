/**
 * What a picked photo says about itself (EXIF): the day it was taken and where. Pure, so it is tested without a phone.
 * The pickers hand EXIF over in different shapes: Android's flat tags (`GPSLatitude` + `GPSLatitudeRef`, a decimal, a
 * "13/1,37/1,18/1" text or a [deg, min, sec] array) and iOS's nested `{Exif}` / `{GPS}` dictionaries. Anything missing
 * or implausible reads as null: a photo with no metadata (a screenshot, a saved chat photo) simply suggests nothing.
 */

export type PhotoMetadata = {
  /** `YYYY-MM-DD`, the phone's local day when the photo was taken. */
  takenOn: string | null;
  /** `HH:MM`, local. */
  takenTime: string | null;
  lat: number | null;
  lng: number | null;
};

export type PhotosSummary = {
  takenOn: string | null;
  lat: number | null;
  lng: number | null;
  /** The photos were taken on more than one day (the earliest is suggested). */
  spansDays: boolean;
  /** Two photos with a location are more than `FAR_APART_KM` apart (the first is suggested). */
  spansPlaces: boolean;
};

export const NO_METADATA: PhotoMetadata = { takenOn: null, takenTime: null, lat: null, lng: null };
export const FAR_APART_KM = 5;

type Bag = Record<string, unknown>;
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A tag by name, from the top level or from the iOS-style nested dictionaries. */
function tag(exif: Bag, names: readonly string[], sections: readonly string[]): unknown {
  for (const name of names) if (exif[name] !== undefined && exif[name] !== null && exif[name] !== '') return exif[name];
  for (const section of sections) {
    const nested = exif[section];
    if (!isBag(nested)) continue;
    for (const name of names) if (nested[name] !== undefined && nested[name] !== null && nested[name] !== '') return nested[name];
  }
  return undefined;
}

const DATE_TIME = /^(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2})/;

function readDateTime(exif: Bag): { takenOn: string; takenTime: string } | null {
  for (const name of ['DateTimeOriginal', 'DateTimeDigitized', 'DateTime']) {
    const value = tag(exif, [name], ['{Exif}', '{TIFF}']);
    if (typeof value !== 'string') continue;
    const match = DATE_TIME.exec(value.trim());
    if (!match) continue;
    const [, year, month, day, hour, minute] = match;
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    if (y < 1990 || m < 1 || m > 12 || d < 1 || d > 31) continue;
    // Rejects 31 February and the like: the date must round-trip.
    const check = new Date(Date.UTC(y, m - 1, d));
    if (check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) continue;
    return { takenOn: `${year}-${month}-${day}`, takenTime: `${hour}:${minute}` };
  }
  return null;
}

/** A number, "13/1" fractions, or a [deg, min, sec] array or "13/1,37/1,18/1" text, as decimal degrees. */
function degrees(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const parts = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : null;
  if (!parts || parts.length === 0 || parts.length > 3) return null;
  const numbers = parts.map((part) => {
    if (typeof part === 'number') return part;
    if (typeof part !== 'string') return NaN;
    const [top, bottom] = part.trim().split('/');
    const numerator = Number(top);
    const denominator = bottom === undefined ? 1 : Number(bottom);
    return denominator === 0 ? NaN : numerator / denominator;
  });
  if (numbers.some((number) => !Number.isFinite(number))) return null;
  const [deg = 0, min = 0, sec = 0] = numbers;
  const magnitude = Math.abs(deg) + min / 60 + sec / 3600;
  return deg < 0 ? -magnitude : magnitude;
}

function readCoordinate(exif: Bag, flat: string, nested: string, negativeRef: 'S' | 'W', limit: number): number | null {
  const raw = degrees(tag(exif, [flat, nested], ['{GPS}']));
  if (raw === null) return null;
  const ref = tag(exif, [`${flat}Ref`, `${nested}Ref`], ['{GPS}']);
  const southOrWest = typeof ref === 'string' && ref.trim().toUpperCase().startsWith(negativeRef);
  const value = southOrWest ? -Math.abs(raw) : raw;
  return Math.abs(value) <= limit ? value : null;
}

/** The day and place a picked photo's EXIF names (null for what it doesn't say). */
export function readPhotoMetadata(exif: unknown): PhotoMetadata {
  if (!isBag(exif)) return NO_METADATA;
  const when = readDateTime(exif);
  const lat = readCoordinate(exif, 'GPSLatitude', 'Latitude', 'S', 90);
  const lng = readCoordinate(exif, 'GPSLongitude', 'Longitude', 'W', 180);
  // Half a coordinate is no coordinate, and 0/0 is the "no fix" value cameras write.
  const place = lat !== null && lng !== null && !(lat === 0 && lng === 0) ? { lat, lng } : { lat: null, lng: null };
  return { takenOn: when?.takenOn ?? null, takenTime: when?.takenTime ?? null, ...place };
}

/**
 * A coordinate as it is kept: five decimals, about a metre (owner, 2026-11-25: the map must show a photo's place accurately; it
 * was three decimals, about 100 m). Never more than the photo said.
 */
export const roundCoordinate = (value: number): number => Math.round(value * 100000) / 100000;

/** Kilometres between two points (haversine). */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * One suggestion for a memory from several photos: the earliest day (never after `today`) and the first photo's
 * location, with flags for photos that disagree so the form can say which it used.
 */
export function summarizePhotos(photos: readonly PhotoMetadata[], today: string): PhotosSummary {
  const days = [...new Set(photos.map((photo) => photo.takenOn).filter((day): day is string => !!day && day <= today))].sort();
  const located = photos.filter((photo): photo is PhotoMetadata & { lat: number; lng: number } => photo.lat !== null && photo.lng !== null);
  const first = located[0];
  const spansPlaces = !!first && located.some((photo) => distanceKm(first.lat, first.lng, photo.lat, photo.lng) > FAR_APART_KM);
  return { takenOn: days[0] ?? null, lat: first?.lat ?? null, lng: first?.lng ?? null, spansDays: days.length > 1, spansPlaces };
}
