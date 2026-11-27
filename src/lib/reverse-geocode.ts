import { Platform } from 'react-native';

import { placeLabel } from '@/lib/place-label';

/** The system geocoder can hang without a connection; a photo's place is a nicety, never worth a wait. */
const GEOCODE_TIMEOUT_MS = 6000;

/**
 * A place name for coordinates (a photo's GPS), or '' when it can't be named: no connection, the geocoder
 * refusing, or, on Android, the location permission not already granted (the system geocoder needs it there, and a
 * photo's place name isn't a reason to ask; the coordinates are kept either way and the owner can type the name).
 * Coordinates go to the phone's own geocoder (Apple's or Google's, as the platform does it), never to our server.
 *
 * `expo-location` is a native module a build made before it was added doesn't have, and importing it there throws:
 * it is loaded here, inside the try, so such a build just names nothing instead of breaking the memory form.
 */
export async function nameThePlace(lat: number, lng: number): Promise<string> {
  try {
    const Location = await import('expo-location');
    if (Platform.OS === 'android' && !(await Location.getForegroundPermissionsAsync()).granted) return '';
    const addresses = await Promise.race([
      Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('geocode timeout')), GEOCODE_TIMEOUT_MS)),
    ]);
    return placeLabel(addresses[0]);
  } catch {
    return '';
  }
}
