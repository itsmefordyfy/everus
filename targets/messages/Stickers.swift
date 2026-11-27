import Messages
import SwiftUI

/// Evy's stickers: the PNGs in Stickers/, with the words VoiceOver and the conversation use for each.
struct EvySticker: Identifiable {
  let file: String
  let label: String
  var id: String { file }

  static let all: [EvySticker] = [
    EvySticker(file: "evy-cheerful", label: "Hi love"),
    EvySticker(file: "evy-in-love", label: "In love"),
    EvySticker(file: "evy-love-notes", label: "A love note"),
    EvySticker(file: "evy-thinking", label: "Thinking of you"),
    EvySticker(file: "evy-happy", label: "Good morning"),
    EvySticker(file: "evy-sleepy", label: "Good night"),
    EvySticker(file: "evy-excited", label: "So excited"),
    EvySticker(file: "evy-flying", label: "Yay"),
    EvySticker(file: "evy-surprised", label: "Surprise"),
    EvySticker(file: "evy-sorry", label: "I am sorry"),
    EvySticker(file: "evy-anniversary", label: "Happy anniversary"),
    EvySticker(file: "evy-milestone", label: "Let us celebrate"),
    EvySticker(file: "evy-memories", label: "Remember this"),
    EvySticker(file: "evy-date-plans", label: "Date night")
  ]

  /// The sticker, or nil when its file is missing from the bundle.
  var sticker: MSSticker? {
    guard let url = Bundle.main.url(forResource: file, withExtension: "png") else { return nil }
    return try? MSSticker(contentsOfFileURL: url, localizedDescription: label)
  }
}

/// One sticker the person can tap to put in the message field or press and drag onto a bubble (`MSStickerView` does both).
struct StickerCell: UIViewRepresentable {
  let sticker: MSSticker

  func makeUIView(context: Context) -> MSStickerView {
    let view = MSStickerView(frame: .zero, sticker: sticker)
    view.isAccessibilityElement = true
    view.accessibilityLabel = sticker.localizedDescription
    view.startAnimating()
    return view
  }

  func updateUIView(_ view: MSStickerView, context: Context) {
    view.sticker = sticker
  }
}
