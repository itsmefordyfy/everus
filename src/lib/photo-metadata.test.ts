import { describe, expect, test } from '@jest/globals';

import { readPhotoMetadata, summarizePhotos } from './photo-metadata';

describe('readPhotoMetadata: date', () => {
  test('reads EXIF DateTimeOriginal as the local day and time', () => {
    expect(readPhotoMetadata({ DateTimeOriginal: '2026:11:20 18:42:11' })).toMatchObject({ takenOn: '2026-11-20', takenTime: '18:42' });
  });

  test('falls back to DateTimeDigitized, then DateTime', () => {
    expect(readPhotoMetadata({ DateTimeDigitized: '2026:03:01 09:05:00' }).takenOn).toBe('2026-03-01');
    expect(readPhotoMetadata({ DateTime: '2025:12:31 23:59:59' }).takenOn).toBe('2025-12-31');
  });

  test('reads iOS-style nested {Exif} dictionaries', () => {
    expect(readPhotoMetadata({ '{Exif}': { DateTimeOriginal: '2026:07:04 12:00:00' } }).takenOn).toBe('2026-07-04');
  });

  test('accepts an ISO-looking date too', () => {
    expect(readPhotoMetadata({ DateTimeOriginal: '2026-02-14T20:30:00' })).toMatchObject({ takenOn: '2026-02-14', takenTime: '20:30' });
  });

  test('ignores missing, empty and impossible dates', () => {
    expect(readPhotoMetadata(null).takenOn).toBeNull();
    expect(readPhotoMetadata(undefined).takenOn).toBeNull();
    expect(readPhotoMetadata({}).takenOn).toBeNull();
    expect(readPhotoMetadata({ DateTimeOriginal: '0000:00:00 00:00:00' }).takenOn).toBeNull();
    expect(readPhotoMetadata({ DateTimeOriginal: '2026:13:40 10:00:00' }).takenOn).toBeNull();
    expect(readPhotoMetadata({ DateTimeOriginal: 42 }).takenOn).toBeNull();
  });
});

describe('readPhotoMetadata: location', () => {
  test('reads decimal GPS with hemisphere references (Android-style flat tags)', () => {
    expect(readPhotoMetadata({ GPSLatitude: 13.6218, GPSLatitudeRef: 'N', GPSLongitude: 123.1948, GPSLongitudeRef: 'E' })).toMatchObject({ lat: 13.6218, lng: 123.1948 });
  });

  test('a southern or western reference makes the number negative', () => {
    expect(readPhotoMetadata({ GPSLatitude: 33.8688, GPSLatitudeRef: 'S', GPSLongitude: 151.2093, GPSLongitudeRef: 'E' }).lat).toBeCloseTo(-33.8688);
    expect(readPhotoMetadata({ GPSLatitude: 40.7128, GPSLatitudeRef: 'N', GPSLongitude: 74.006, GPSLongitudeRef: 'W' }).lng).toBeCloseTo(-74.006);
  });

  test('an already-negative number is not flipped twice', () => {
    expect(readPhotoMetadata({ GPSLatitude: -33.8688, GPSLatitudeRef: 'S', GPSLongitude: 151.2, GPSLongitudeRef: 'E' }).lat).toBeCloseTo(-33.8688);
  });

  test('reads degrees/minutes/seconds as text or an array', () => {
    const text = readPhotoMetadata({ GPSLatitude: '13/1,37/1,1848/100', GPSLatitudeRef: 'N', GPSLongitude: '123/1,11/1,4128/100', GPSLongitudeRef: 'E' });
    expect(text.lat).toBeCloseTo(13 + 37 / 60 + 18.48 / 3600, 5);
    expect(text.lng).toBeCloseTo(123 + 11 / 60 + 41.28 / 3600, 5);
    const array = readPhotoMetadata({ GPSLatitude: [13, 37, 18.48], GPSLatitudeRef: 'N', GPSLongitude: [123, 11, 41.28], GPSLongitudeRef: 'E' });
    expect(array.lat).toBeCloseTo(text.lat as number, 5);
  });

  test('reads iOS-style nested {GPS} dictionaries', () => {
    expect(readPhotoMetadata({ '{GPS}': { Latitude: 14.5995, LatitudeRef: 'N', Longitude: 120.9842, LongitudeRef: 'E' } })).toMatchObject({ lat: 14.5995, lng: 120.9842 });
  });

  test('ignores missing, out-of-range and null-island coordinates', () => {
    expect(readPhotoMetadata({}).lat).toBeNull();
    expect(readPhotoMetadata({ GPSLatitude: 95, GPSLatitudeRef: 'N', GPSLongitude: 10, GPSLongitudeRef: 'E' }).lat).toBeNull();
    expect(readPhotoMetadata({ GPSLatitude: 0, GPSLatitudeRef: 'N', GPSLongitude: 0, GPSLongitudeRef: 'E' }).lat).toBeNull();
    // Half a coordinate is no coordinate.
    expect(readPhotoMetadata({ GPSLatitude: 13.6, GPSLatitudeRef: 'N' })).toMatchObject({ lat: null, lng: null });
  });
});

describe('summarizePhotos', () => {
  const day = (takenOn: string | null, lat: number | null = null, lng: number | null = null) => ({ takenOn, takenTime: null, lat, lng });

  test('uses the earliest day and the first photo with a location', () => {
    const result = summarizePhotos([day('2026-11-21'), day('2026-11-20', 13.62, 123.19), day('2026-11-22', 13.63, 123.2)], '2026-11-23');
    expect(result).toMatchObject({ takenOn: '2026-11-20', lat: 13.62, lng: 123.19, spansDays: true, spansPlaces: false });
  });

  test('photos from one day are not "different days"', () => {
    expect(summarizePhotos([day('2026-11-20'), day('2026-11-20')], '2026-11-23')).toMatchObject({ takenOn: '2026-11-20', spansDays: false });
  });

  test('places more than 5 km apart are flagged', () => {
    expect(summarizePhotos([day('2026-11-20', 13.62, 123.19), day('2026-11-20', 14.6, 120.98)], '2026-11-23').spansPlaces).toBe(true);
  });

  test('never suggests a day after today', () => {
    expect(summarizePhotos([day('2026-12-25')], '2026-11-23').takenOn).toBeNull();
    expect(summarizePhotos([day('2026-12-25'), day('2026-11-01')], '2026-11-23').takenOn).toBe('2026-11-01');
  });

  test('nothing readable gives nothing', () => {
    expect(summarizePhotos([], '2026-11-23')).toEqual({ takenOn: null, lat: null, lng: null, spansDays: false, spansPlaces: false });
    expect(summarizePhotos([day(null), day(null)], '2026-11-23')).toEqual({ takenOn: null, lat: null, lng: null, spansDays: false, spansPlaces: false });
  });
});
