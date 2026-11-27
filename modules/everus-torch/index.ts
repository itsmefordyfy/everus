import { requireOptionalNativeModule } from 'expo';

type EverusTorchNativeModule = {
  setTorchAsync(on: boolean): Promise<boolean>;
};

// Optional: a build made before this module was added, and web, don't have it, and then the torch simply doesn't light.
const native = requireOptionalNativeModule<EverusTorchNativeModule>('EverusTorch');

/** True when this build can switch the torch on its own (no camera session, no camera permission). */
export function isTorchAvailable(): boolean {
  return native !== null;
}

/** Turns the phone's torch on or off. Resolves false when the phone has no torch or the system refused. Never throws. */
export async function setTorch(on: boolean): Promise<boolean> {
  try {
    return (await native?.setTorchAsync(on)) ?? false;
  } catch {
    return false;
  }
}
