import Foundation

/// What the phone pushes: a mirror of `WatchSnapshot` in `src/features/watch/types.ts`. `v` is the shape's version.
struct WatchSnapshot: Codable, Equatable {
  struct Next: Codable, Equatable {
    let title: String
    /// `YYYY-MM-DD`: the Watch counts the days itself, so the countdown is right after midnight.
    let date: String
    let kind: String
  }
  struct Plan: Codable, Equatable {
    let id: String
    let title: String
    /// An ISO instant.
    let at: String
    let place: String?
  }
  /// The next time together (Long distance, EverUs Pro). Only present when the couple has Plus and is apart, so a Free phone never sends it.
  struct Visit: Codable, Equatable {
    /// `YYYY-MM-DD`: the Watch counts the days itself.
    let date: String
    /// Where (the planner's route, or the note set on Long distance); nil when none was given.
    let title: String?
  }
  struct Question: Codable, Equatable {
    let mine: Bool
    let partner: Bool
  }
  struct QuickNote: Codable, Equatable, Identifiable {
    let id: String
    let kind: String
    let label: String
    let text: String
  }

  let v: Int
  let sentAt: Double
  let names: String
  let partnerName: String?
  let linked: Bool
  let startDate: String?
  let next: Next?
  let plan: Plan?
  /// Absent from an older phone app and for a Free couple.
  let visit: Visit?
  let question: Question
  /// Epoch ms when another pulse may go; nil means now.
  let pulseReadyAt: Double?
  let quickNotes: [QuickNote]
  /// Whether sending from the Watch is open (EverUs Pro, or the plan not yet known). Absent from an older phone app: read as open, the phone still decides.
  let plus: Bool?

  /// The glance is free; a heart or a note from the wrist is Pro.
  var canSend: Bool { plus ?? true }

  /// The partner's name for words on screen.
  var partner: String { partnerName?.isEmpty == false ? partnerName! : "your partner" }
}

/// The phone's answer to a command: mirror of `WatchResult`.
struct CommandResult {
  let ok: Bool
  let reason: String?
  let data: [String: Any]

  static func failed(_ reason: String) -> CommandResult { CommandResult(ok: false, reason: reason, data: [:]) }

  static func parse(_ json: String) -> CommandResult {
    guard let raw = try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any], let ok = raw["ok"] as? Bool else {
      return .failed("failed")
    }
    return CommandResult(ok: ok, reason: raw["reason"] as? String, data: raw["data"] as? [String: Any] ?? [:])
  }
}
