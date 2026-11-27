import SwiftUI
import WatchKit

// Shared pieces of the Watch app, designed to Apple's "Designing for watchOS": one clear focus per screen, system text styles
// (they follow Dynamic Type), full-width primary buttons, state shown with a symbol and words (never colour alone), haptics on
// the moments that matter.

/// Haptics on the wrist: a success or failure once a command has an answer.
enum Haptic {
  static func play(_ type: WKHapticType) { WKInterfaceDevice.current().play(type) }

  /// The tick that matches a command's answer.
  static func answered(_ result: CommandResult) { play(result.ok ? .success : .failure) }
}

/// A solid full-width primary button. Bordered buttons turn a brand colour into dim grey with unreadable text on a Watch, so the fill is drawn here.
struct PrimaryButtonStyle: ButtonStyle {
  var color: Color = everUsFill
  @Environment(\.isEnabled) private var isEnabled

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.headline)
      .foregroundStyle(.white)
      .frame(maxWidth: .infinity, minHeight: 44)
      .background(color.opacity(isEnabled ? (configuration.isPressed ? 0.7 : 1) : 0.35), in: RoundedRectangle(cornerRadius: 22, style: .continuous))
  }
}

/// Why a row is locked: sending from the Watch is Pro, and the paywall lives on the iPhone (a Watch can't buy). A symbol and words, never colour alone.
struct ProNote: View {
  var body: some View {
    Label("Sending from your Watch is part of EverUs Pro. Unlock it in EverUs on your iPhone.", systemImage: "lock.fill")
      .font(.footnote)
      .foregroundStyle(.secondary)
      .multilineTextAlignment(.leading)
  }
}

/// A screen that is only words: the cases with nothing to show, each with a symbol and a next step.
struct NoticeView: View {
  let title: String
  let message: String
  var symbol: String?

  var body: some View {
    ScrollView {
      VStack(spacing: 6) {
        if let symbol { Image(systemName: symbol).font(.title2).foregroundStyle(everUsRose).accessibilityHidden(true) }
        Text(title).font(.headline).multilineTextAlignment(.center)
        Text(message).font(.footnote).multilineTextAlignment(.center).foregroundStyle(.secondary)
      }
      .frame(maxWidth: .infinity)
    }
    // Short words sit in the middle of the screen; longer ones scroll.
    .scrollBounceBehavior(.basedOnSize)
    .defaultScrollAnchor(.center)
  }
}

/// A small line of status: a symbol and words in a state colour (the colour is never the only carrier).
struct StatusLine: View {
  let text: String
  let symbol: String
  var tint: Color = .secondary

  var body: some View {
    Label(text, systemImage: symbol).font(.footnote).foregroundStyle(tint)
  }
}

/// The error or hint under a button.
struct NoteText: View {
  let text: String

  var body: some View {
    Label(text, systemImage: "exclamationmark.triangle.fill")
      .font(.footnote)
      .foregroundStyle(.orange)
      .multilineTextAlignment(.leading)
  }
}
