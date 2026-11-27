import type { Href } from 'expo-router';

/**
 * This module's links in one place. Written as paths and cast, because the typed-routes file (.expo/types) learns new
 * routes only when Metro regenerates it.
 */
const path = (value: string) => value as Href;
const query = (params: Record<string, string | undefined>) => {
  const pairs = Object.entries(params).filter((entry): entry is [string, string] => !!entry[1]);
  return pairs.length ? `?${pairs.map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&')}` : '';
};

export const NOTE_ROUTES = {
  // The heart lamp (features/lamp, which imports this feature, so its path is written here rather than imported).
  lamp: path('/lamp'),
  inbox: path('/notes'),
  compose: (params: { kind?: string; prompt?: string } = {}) => path(`/notes/new${query(params)}`),
  note: (id: string) => path(`/notes/${encodeURIComponent(id)}`),
  openWhen: path('/open-when'),
  openWhenCompose: path('/open-when/new'),
  openWhenLetter: (id: string) => path(`/open-when/${encodeURIComponent(id)}`),
  capsules: path('/capsules'),
  capsuleCompose: path('/capsules/new'),
  capsule: (id: string) => path(`/capsules/${encodeURIComponent(id)}`),
  capsuleAdd: (capsuleId: string) => path(`/capsules/add${query({ capsule: capsuleId })}`),
};
