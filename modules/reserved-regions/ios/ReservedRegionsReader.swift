import UIKit

/// What UIKit says is reserved in the key window, as plain dictionaries for JavaScript. UIKit only has these on iOS 27.1
/// and later (iPhone Duo's system); before that this answers nothing, so every other phone is unaffected.
enum ReservedRegionsReader {
  /// The active reserved regions in window coordinates (points): `occlusion` for the cameras, `division` for the fold
  /// when the device is partly open. Frames include the margins UIKit asks content to keep around the region.
  @MainActor
  static func regions() -> [[String: Any]] {
    guard #available(iOS 27.1, *), let window = keyWindow() else { return [] }
    var result: [[String: Any]] = []
    for (name, kind) in [("occlusion", UIView.ReservedRegion.Kind.occlusion), ("division", UIView.ReservedRegion.Kind.division)] {
      for region in window.reservedRegions(kind: kind) where region.isActive {
        // The window's own coordinate space is the one React Native's measureInWindow reports.
        let frame = region.frame
        result.append([
          "kind": name,
          "id": String(describing: region.id),
          "x": Double(frame.origin.x),
          "y": Double(frame.origin.y),
          "width": Double(frame.size.width),
          "height": Double(frame.size.height),
        ])
      }
    }
    return result
  }

  @MainActor
  private static func keyWindow() -> UIWindow? {
    UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap(\.windows)
      .first(where: \.isKeyWindow)
  }
}
