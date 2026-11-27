import { useEffect, useState } from 'react';

import { setTorch } from '@/modules/everus-torch';

import { TORCH_HOLD_MS, torchLit } from '../lib/lamp';

export type LampTorchProps = {
  /** The partner is touching their lamp right now (alone or with you). */
  partnerTouching: boolean;
  /** When the partner's current, unbroken touch began; null while they aren't touching. */
  touchingSince: number | null;
};

/**
 * The phone's torch, lit by the partner's held touch. It is switched directly (`modules/everus-torch`: `AVCaptureDevice.torchMode`
 * on iPhone, `CameraManager.setTorchMode` on Android), **never through the camera**: no camera session starts, no camera
 * permission is asked, the camera indicator doesn't show and nothing is ever recorded (owner, 2026-11-26: "will the torch light up
 * while not using the camera or video? it seems to trigger the camera, which is a privacy concern"; before, a hidden one-pixel
 * camera view ran with `enableTorch`). The torch lights only once their touch has lasted `TORCH_HOLD_MS`, then stays on, steady,
 * until they let go: quick taps never light it and it never flashes (owner, 2026-11-25; the rule is `torchLit`). A build without
 * the module simply has no torch. Renders nothing; the torch is put out when the touch ends and when the screen closes.
 */
export function LampTorch({ partnerTouching, touchingSince }: LampTorchProps) {
  // The touch (by its start time) that has lasted long enough to light the torch. A new touch has a new start time, so a
  // tap after a hold starts the count again instead of lighting at once.
  const [heldSince, setHeldSince] = useState<number | null>(null);

  // Waits out the hold, then lights for this touch only.
  useEffect(() => {
    if (!partnerTouching || touchingSince === null) return;
    const timer = setTimeout(() => {
      if (torchLit(true, touchingSince, Date.now())) setHeldSince(touchingSince);
    }, Math.max(0, TORCH_HOLD_MS - (Date.now() - touchingSince)));
    return () => clearTimeout(timer);
  }, [partnerTouching, touchingSince]);

  const lit = partnerTouching && touchingSince !== null && heldSince === touchingSince;

  useEffect(() => {
    if (!lit) return;
    void setTorch(true);
    // Put out when the touch ends, the lamp closes or the app leaves the front (the screen leaves the channel then too).
    return () => {
      void setTorch(false);
    };
  }, [lit]);

  return null;
}
