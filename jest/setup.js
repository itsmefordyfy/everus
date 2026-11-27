/* global jest */
// Pure-logic tests can import feature indexes that pull in animated components; Reanimated's own mock stands in.
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

// expo-crypto's native module isn't in Node: Node's own UUIDs stand in, so ids stay real UUIDs in tests.
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual('node:crypto').randomUUID(),
}));

// expo-sqlite's key-value store is native. An in-memory map with the same sync and async calls stands in;
// `globalThis.__kv` lets a test clear it (`__kv.clear()`) between cases.
jest.mock('expo-sqlite/kv-store', () => {
  // One map per test file, even across jest.isolateModules (a "relaunch" must see what was saved).
  const map = globalThis.__kv ?? new Map();
  globalThis.__kv = map;
  const storage = {
    getItemSync: (key) => (map.has(key) ? map.get(key) : null),
    setItemSync: (key, value) => {
      map.set(key, typeof value === 'function' ? value(map.has(key) ? map.get(key) : null) : value);
    },
    removeItemSync: (key) => map.delete(key),
    getAllKeysSync: () => [...map.keys()],
    clearSync: () => {
      map.clear();
      return true;
    },
    getItemAsync: async (key) => storage.getItemSync(key),
    setItemAsync: async (key, value) => storage.setItemSync(key, value),
    removeItemAsync: async (key) => storage.removeItemSync(key),
    getAllKeysAsync: async () => storage.getAllKeysSync(),
    clearAsync: async () => storage.clearSync(),
  };
  return { __esModule: true, default: storage, Storage: storage, AsyncStorage: storage };
});
