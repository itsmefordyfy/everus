import { requireOptionalNativeModule } from 'expo';

/**
 * A region of the window the system reserves, in points from the window's top left. `occlusion` is a camera on the
 * display; `division` is the fold of the open iPhone Duo (a tall, thin rect while the device is partly open and wide).
 */
export type ReservedRegion = {
  kind: 'occlusion' | 'division';
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type EventSubscription = { remove(): void };

type ReservedRegionsNativeModule = {
  getRegionsAsync(): Promise<ReservedRegion[]>;
  addListener(event: 'onChange', listener: (event: { regions: ReservedRegion[] }) => void): EventSubscription;
};

// Optional: Android, web, iPhones before iOS 27.1 and builds made before this module was added don't have it, and
// then no region is ever reported.
const native = requireOptionalNativeModule<ReservedRegionsNativeModule>('ReservedRegions');

/** True when this build can ask the system for reserved regions. */
export function areReservedRegionsAvailable(): boolean {
  return native !== null;
}

export async function getReservedRegions(): Promise<ReservedRegion[]> {
  try {
    return (await native?.getRegionsAsync()) ?? [];
  } catch {
    return [];
  }
}

/** Calls back with the active regions whenever they change; returns the way to stop listening. */
export function watchReservedRegions(onChange: (regions: ReservedRegion[]) => void): () => void {
  if (!native) return () => {};
  const subscription = native.addListener('onChange', (event) => onChange(event.regions));
  return () => subscription.remove();
}
