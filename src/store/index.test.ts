/* eslint-disable @typescript-eslint/no-require-imports -- jest.isolateModules needs require() to build the store again, as a new launch would (dynamic import needs --experimental-vm-modules). */
import { beforeEach, describe, expect, jest, test } from '@jest/globals';

type StoreModule = typeof import('./index');
type SliceModule = typeof import('./settings-slice');

const kv = () => (globalThis as { __kv?: Map<string, string> }).__kv as Map<string, string>;

/** The store as a fresh launch builds it (new module instances, same saved key-value data). */
function loadStore(): { store: StoreModule['store']; slice: SliceModule } {
  let loaded: { store: StoreModule['store']; slice: SliceModule } | undefined;
  jest.isolateModules(() => {
    loaded = { store: (require('./index') as StoreModule).store, slice: require('./settings-slice') as SliceModule };
  });
  return loaded as { store: StoreModule['store']; slice: SliceModule };
}

beforeEach(() => {
  require('expo-sqlite/kv-store');
  kv().clear();
});

describe('store persistence', () => {
  test('a fresh install starts with the defaults', () => {
    const { store, slice } = loadStore();
    expect(store.getState().settings).toEqual(slice.initialSettingsState);
  });

  test('settings are saved at once and read back on the next launch', () => {
    const first = loadStore();
    first.store.dispatch(first.slice.accentChanged('lavender'));
    first.store.dispatch(first.slice.appearanceChanged('dark'));
    expect(JSON.parse(kv().get('settings:v1') as string)).toMatchObject({ accent: 'lavender', appearance: 'dark' });

    const second = loadStore();
    expect(second.store.getState().settings).toMatchObject({ accent: 'lavender', appearance: 'dark' });
  });

  test('the rating question\'s memory is saved on its own key and read back, and a broken one starts over', () => {
    const first = loadStore();
    first.store.dispatch({ type: 'review/appForeground', payload: { today: '2026-12-01', now: 1000 } });
    expect(JSON.parse(kv().get('review:v1') as string)).toMatchObject({ firstSeenOn: '2026-12-01', sessions: 1, activeDays: 1 });
    expect(loadStore().store.getState().review).toMatchObject({ firstSeenOn: '2026-12-01', sessions: 1 });

    kv().set('review:v1', '{not json');
    expect(loadStore().store.getState().review.sessions).toBe(0);
  });

  test('a broken saved value falls back to the defaults', () => {
    kv().set('settings:v1', '{not json');
    const { store, slice } = loadStore();
    expect(store.getState().settings).toEqual(slice.initialSettingsState);
  });
});
