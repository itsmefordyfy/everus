import SwiftUI

/// A few ready-made love notes: tap one to send it to your partner through the phone. Nothing is typed on a wrist.
struct NotesView: View {
  let snapshot: WatchSnapshot
  @Environment(\.dismiss) private var dismiss
  @State private var sendingId: String?
  @State private var sentLabel: String?
  @State private var note: String?

  var body: some View {
    Group {
      if let sentLabel {
        NoticeView(title: "Sent to \(snapshot.partner)", message: "“\(sentLabel)” is on its way.", symbol: "heart.fill")
          .task {
            try? await Task.sleep(nanoseconds: 2_000_000_000)
            dismiss()
          }
      } else {
        List {
          Section {
            ForEach(snapshot.quickNotes) { quick in
              Button {
                Task { await send(quick) }
              } label: {
                VStack(alignment: .leading, spacing: 2) {
                  Text(quick.label).font(.headline).lineLimit(1)
                  Text(quick.text).font(.footnote).foregroundStyle(.secondary).lineLimit(2)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
              }
              .disabled(sendingId != nil)
              .overlay(alignment: .trailing) { if sendingId == quick.id { ProgressView() } }
              .accessibilityHint("Sends this note to \(snapshot.partner)")
            }
          } footer: {
            if let note { NoteText(text: note) }
          }
        }
        .navigationTitle("Send a note")
        .navigationBarTitleDisplayMode(.inline)
        .containerBackground(everUsFill.opacity(0.55).gradient, for: .navigation)
        .tint(everUsRose)
      }
    }
  }

  private func send(_ quick: WatchSnapshot.QuickNote) async {
    sendingId = quick.id
    note = nil
    let result = await PhoneLink.shared.send("note.send", fields: ["noteId": quick.id])
    sendingId = nil
    Haptic.answered(result)
    if result.ok {
      sentLabel = quick.label
    } else {
      note = result.reason == "unreachable" ? "Open EverUs on your iPhone, then try again." : "Couldn’t send. Try again."
    }
  }
}
