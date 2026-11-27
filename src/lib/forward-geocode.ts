import { Platform } from 'react-native';

/** The system geocoder can hang without a connection; a memory's pin is a nicety, never worth a wait. */
const GEOCODE_TIMEOUT_MS = 6000;

/**
 * The coordinates of a place the owner named ("Oia, Santorini"), or null when the phone can't say: no connection, the
 * geocoder finding nothing, or, on Android, the location permission not already granted (a memory's pin isn't a reason to
 * ask). The name goes to the phone's own geocoder (Apple's or Google's, as the platform does it), never to our server.
 * `expo-location` is loaded inside the try, so a build without it just finds nothing.
 */
export async function locateThePlace(name: string): Promise<{ lat: number; lng: number } | null> {
  const text = name.trim();
  if (!text) return null;
  try {
    const Location = await import('expo-location');
    if (Platform.OS === 'android' && !(await Location.getForegroundPermissionsAsync()).granted) return null;
    const found = await Promise.race([
      Location.geocodeAsync(text),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('geocode timeout')), GEOCODE_TIMEOUT_MS)),
    ]);
    const first = found[0];
    return first && Number.isFinite(first.latitude) && Number.isFinite(first.longitude) ? { lat: first.latitude, lng: first.longitude } : null;
  } catch {
    return null;
  }
}
