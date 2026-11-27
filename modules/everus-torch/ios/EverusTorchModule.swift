import AVFoundation
import ExpoModulesCore

/**
 * The phone's torch for the heart lamp: it lights while the partner holds their lamp (owner, 2026-11-26: "is there a way that
 * the torch will light up while not using the camera or video? it seems to trigger the camera, which is a privacy concern").
 * `AVCaptureDevice.torchMode` needs no capture session and no camera permission, so no camera starts, the camera indicator
 * doesn't show and nothing is ever recorded. The torch is put out when the module goes away and when the app leaves the front.
 */
public class EverusTorchModule: Module {
  public func definition() -> ModuleDefinition {
    Name("EverusTorch")

    AsyncFunction("setTorchAsync") { (on: Bool) -> Bool in
      Self.setTorch(on)
    }

    OnAppEntersBackground {
      _ = Self.setTorch(false)
    }

    OnDestroy {
      _ = Self.setTorch(false)
    }
  }

  private static func setTorch(_ on: Bool) -> Bool {
    guard let device = AVCaptureDevice.default(for: .video), device.hasTorch else { return false }
    do {
      try device.lockForConfiguration()
      defer { device.unlockForConfiguration() }
      if on {
        guard device.isTorchModeSupported(.on) else { return false }
        try device.setTorchModeOn(level: AVCaptureDevice.maxAvailableTorchLevel)
      } else if device.torchMode != .off {
        device.torchMode = .off
      }
      return true
    } catch {
      return false
    }
  }
}
