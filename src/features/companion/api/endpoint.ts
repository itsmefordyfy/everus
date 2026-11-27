import Constants from 'expo-constants';

/**
 * Where the app reaches Ask Evy's server route. A release build needs the deployed EAS Hosting origin in
 * EXPO_PUBLIC_API_ORIGIN (a public address, never a secret: the keys stay on the server). In development the route
 * runs on the Expo dev server, whose address the dev build knows (`hostUri`).
 */
const API_ORIGIN = (process.env.EXPO_PUBLIC_API_ORIGIN ?? '').replace(/\/+$/, '');

export function companionOrigin(): string {
  if (API_ORIGIN) return API_ORIGIN;
  if (!__DEV__) return '';
  const host = Constants.expoConfig?.hostUri;
  return host ? `http://${host}` : '';
}

/**
 * False when requests would go nowhere (a release built without the server's origin): the app says Evy isn't available
 * yet. In development it is always reachable: a dev client often has no `hostUri`, and then the relative
 * `/api/companion` goes to the dev server by itself, as the couple route's does (2026-11-23: the dev build said "Ask
 * Evy isn't available yet" because of this, though the key and server were fine).
 */
export function companionServerConfigured(): boolean {
  return __DEV__ || companionOrigin().startsWith('https://');
}

export const companionEndpoint = () => `${companionOrigin()}/api/companion`;
