import SwiftUI

/// What the drawer last did, shown under the hearts so a tap is never silent.
final class MessagesModel: ObservableObject {
  @Published var status: String?
  @Published var failed = false

  func show(_ text: String, failed: Bool) {
    status = text
    self.failed = failed
    UINotificationFeedbackGenerator().notificationOccurred(failed ? .error : .success)
  }
}

/// What the Messages drawer shows: Evy's stickers, and heart cards to send. Two tabs; a heart card is inserted in the
/// message field with the person's own send tap.
struct MessagesRootView: View {
  @ObservedObject var model: MessagesModel
  let insertCard: (HeartCard) -> Void
  let requestExpanded: () -> Void

  private enum Tab: String, CaseIterable, Identifiable {
    case stickers = "Stickers"
    case hearts = "Hearts"
    var id: String { rawValue }
  }

  @State private var tab: Tab = .stickers

  private let columns = [GridItem(.adaptive(minimum: 96), spacing: 12)]
  // The app's brand burgundy; the rest of the screen uses the system's colours so it follows light and dark.
  private let burgundy = Color(red: 0.443, green: 0.231, blue: 0.298)

  var body: some View {
    VStack(spacing: 0) {
      Picker("EverUs", selection: $tab) {
        ForEach(Tab.allCases) { Text($0.rawValue).tag($0) }
      }
      .pickerStyle(.segmented)
      .padding(.horizontal, 16)
      .padding(.vertical, 10)

      ScrollView {
        switch tab {
        case .stickers:
          LazyVGrid(columns: columns, spacing: 12) {
            ForEach(EvySticker.all) { item in
              if let sticker = item.sticker {
                StickerCell(sticker: sticker)
                  .frame(width: 96, height: 96)
              }
            }
          }
          .padding(16)
        case .hearts:
          VStack(spacing: 10) {
            ForEach(HeartCard.all) { heart in
              Button {
                insertCard(heart)
              } label: {
                HStack(spacing: 12) {
                  Image(systemName: "heart.fill").foregroundStyle(.red)
                  Text(heart.phrase)
                    .font(.system(size: 16, weight: .semibold, design: .serif))
                    .foregroundStyle(.primary)
                    .multilineTextAlignment(.leading)
                  Spacer()
                  Image(systemName: "paperplane.fill").foregroundStyle(burgundy).opacity(0.8)
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 12)
                .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .frame(minHeight: 44)
              }
              .buttonStyle(.plain)
              .accessibilityLabel("Send a heart card: \(heart.phrase)")
            }
          }
          .padding(16)
        }
      }

      if let status = model.status, tab == .hearts {
        Text(status)
          .font(.footnote.weight(.semibold))
          .foregroundStyle(model.failed ? Color.red : Color.green)
          .frame(maxWidth: .infinity)
          .padding(.vertical, 8)
          .background(Color(.secondarySystemBackground))
      }
    }
    .background(Color(.systemBackground))
    .onChange(of: tab) { _, _ in requestExpanded() }
  }
}
