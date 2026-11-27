import { TurboModuleRegistry } from 'react-native';

/**
 * Whether this build can draw the memory map. react-native-maps is a native module, so a dev client built before it was
 * added (and Expo Go) doesn't have it: the screen then lists the places instead of crashing.
 *
 * Never reads a native registry unguarded: a release export (`expo export:embed`) loads every route in Node on
 * react-native-web, where `TurboModuleRegistry` doesn't exist (CarMind's archive failed on exactly this, 2026-11-13).
 */
export const HAS_NATIVE_MAP: boolean = process.env.EXPO_OS !== 'web' && typeof TurboModuleRegistry?.get === 'function' && safeHas('RNMapsAirModule');

function safeHas(name: string): boolean {
  try {
    return TurboModuleRegistry.get(name) != null;
  } catch {
    return false;
  }
}

/**
 * The map is drawn on iPhone and iPad only, where it is Apple Maps (no key, no account, nothing of ours in between).
 * Android's map is Google's and needs an API key this app doesn't have, so Android lists the places.
 */
export const MAP_AVAILABLE: boolean = process.env.EXPO_OS === 'ios' && HAS_NATIVE_MAP;

/** Why the map isn't drawn, for the one line the list view says; null when it is. */
export function mapUnavailableReason(): 'android' | 'build' | null {
  if (MAP_AVAILABLE) return null;
  return process.env.EXPO_OS === 'ios' ? 'build' : 'android';
}
