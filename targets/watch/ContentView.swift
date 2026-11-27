import SwiftUI

struct ContentView: View {
  @StateObject private var link = PhoneLink.shared

  var body: some View {
    NavigationStack {
      if let debug = debugScreen(shownSnapshot) {
        debug
      } else if link.unreadable {
        NoticeView(title: "Update EverUs", message: "EverUs on your iPhone is newer than this Watch app. Update it from the Watch app on your iPhone.", symbol: "arrow.down.circle")
      } else if let snapshot = shownSnapshot {
        GlanceView(snapshot: snapshot, reachable: shownReachable)
      } else {
        NoticeView(title: "EverUs", message: "Open EverUs on your iPhone to bring your story here.", symbol: "heart")
      }
    }
  }

  #if DEBUG
  /// `-snapshotb64 <base64 of a snapshot JSON>` stands in for the phone's snapshot (and counts as reachable), for a Watch simulator that has no live phone link.
  private var shownSnapshot: WatchSnapshot? {
    if let encoded = UserDefaults.standard.string(forKey: "snapshotb64"), let data = Data(base64Encoded: encoded), let snapshot = try? JSONDecoder().decode(WatchSnapshot.self, from: data) { return snapshot }
    return link.snapshot
  }
  private var shownReachable: Bool { UserDefaults.standard.string(forKey: "snapshotb64") != nil || link.reachable }

  /// Simulator checks only (the Watch simulator can't be tapped): `simctl launch <watch> <id> -screen glance|comingup|today|notes|sent [-note love]` opens that screen, and
  /// `-sendb64 <base64 of {"type":"pulse.send"}>` sends one command (UserDefaults would parse a bare `{…}` argument as a property list)
  /// over the real link and prints the phone's answer. Compiled out of release builds.
  private func debugScreen(_ snapshot: WatchSnapshot?) -> AnyView? {
    if let encoded = UserDefaults.standard.string(forKey: "sendb64"), let data = Data(base64Encoded: encoded), let json = String(data: data, encoding: .utf8) { return AnyView(DebugSendView(json: json)) }
    guard let snapshot, let name = UserDefaults.standard.string(forKey: "screen") else { return nil }
    switch name {
    case "notes": return AnyView(NotesView(snapshot: snapshot))
    case "glance": return AnyView(GlanceView(snapshot: snapshot, reachable: shownReachable))
    case "comingup": return AnyView(GlanceView(snapshot: snapshot, reachable: shownReachable, initialPage: .comingUp))
    case "today": return AnyView(GlanceView(snapshot: snapshot, reachable: shownReachable, initialPage: .today))
    // The confirmation a note shows once the phone has sent it (`-note <quick note id>`), without sending anything.
    case "sent":
      let label = snapshot.quickNotes.first { $0.id == UserDefaults.standard.string(forKey: "note") }?.label ?? "I love you"
      return AnyView(NoticeView(title: "Sent to \(snapshot.partner)", message: "“\(label)” is on its way.", symbol: "heart.fill").containerBackground(everUsFill.opacity(0.55).gradient, for: .navigation))
    default: return nil
    }
  }
  #else
  private var shownSnapshot: WatchSnapshot? { link.snapshot }
  private var shownReachable: Bool { link.reachable }
  private func debugScreen(_ snapshot: WatchSnapshot?) -> AnyView? { nil }
  #endif
}

#if DEBUG
/// Sends the command in the `-sendb64` launch argument over the real link and prints what the phone answered.
struct DebugSendView: View {
  let json: String
  @State private var text = "starting…"

  var body: some View {
    ScrollView { Text(text).font(.system(size: 12)) }
      .task {
        guard var command = try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any], let type = command.removeValue(forKey: "type") as? String else {
          text = "bad -sendb64: \(json.prefix(60))"
          return
        }
        text = "sending \(type)…"
        try? await Task.sleep(nanoseconds: 4_000_000_000)
        let id = (command.removeValue(forKey: "id") as? String) ?? UUID().uuidString
        let result = await PhoneLink.shared.send(type, fields: command, id: id)
        text = "\(type)\nok=\(result.ok) \(result.reason ?? "")\n\(result.data)"
      }
  }
}
#endif
