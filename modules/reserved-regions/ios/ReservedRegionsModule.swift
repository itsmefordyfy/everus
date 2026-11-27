import ExpoModulesCore

private let onChange = "onChange"

/**
 * The screen's reserved regions for JavaScript: where the fold divides the open iPhone Duo and where the cameras
 * cover the display, so layouts can keep their columns and controls clear of them. Nothing is reported on phones whose
 * system doesn't have the API, and nothing runs until JavaScript listens.
 */
public class ReservedRegionsModule: Module {
  private var timer: Timer?
  private var last: [[String: Any]] = []

  public func definition() -> ModuleDefinition {
    Name("ReservedRegions")

    Events(onChange)

    // UIKit is read on the main queue.
    AsyncFunction("getRegionsAsync") { () -> [[String: Any]] in
      MainActor.assumeIsolated { ReservedRegionsReader.regions() }
    }.runOnQueue(.main)

    // The fold can open or close without the window's size changing, and UIKit has no notification for it, so while
    // JavaScript listens the regions are read twice a second and an event goes out only when they differ.
    OnStartObserving(onChange) {
      DispatchQueue.main.async { [weak self] in self?.startWatching() }
    }
    OnStopObserving(onChange) {
      DispatchQueue.main.async { [weak self] in self?.stopWatching() }
    }
  }

  private func startWatching() {
    guard timer == nil else { return }
    timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
      guard let self else { return }
      let regions = MainActor.assumeIsolated { ReservedRegionsReader.regions() }
      if !NSArray(array: regions).isEqual(to: self.last) {
        self.last = regions
        self.sendEvent(onChange, ["regions": regions])
      }
    }
  }

  private func stopWatching() {
    timer?.invalidate()
    timer = nil
  }
}
