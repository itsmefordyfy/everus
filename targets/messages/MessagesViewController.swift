import Messages
import SwiftUI
import UIKit

/// EverUs in iMessage: Evy's stickers and heart cards.
///
/// The target's Info.plist names this class as its principal class (@bacons/apple-targets writes no plist for an `imessage`
/// target, so the file in this folder is the whole of it).
final class MessagesViewController: MSMessagesAppViewController {
  private var host: UIHostingController<MessagesRootView>?
  private let model = MessagesModel()

  override func viewDidLoad() {
    super.viewDidLoad()
    let root = MessagesRootView(
      model: model,
      insertCard: { [weak self] heart in self?.insert(heart) },
      requestExpanded: { [weak self] in self?.requestPresentationStyle(.expanded) }
    )
    let controller = UIHostingController(rootView: root)
    addChild(controller)
    controller.view.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(controller.view)
    NSLayoutConstraint.activate([
      controller.view.topAnchor.constraint(equalTo: view.topAnchor),
      controller.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
      controller.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      controller.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
    ])
    controller.didMove(toParent: self)
    host = controller
  }

  /// Puts a heart card in the message field; the person still taps send. Nothing here fails silently: when the card can't be
  /// added the plain words are put there instead, and the screen says what happened either way.
  private func insert(_ heart: HeartCard) {
    guard let conversation = activeConversation else {
      model.show("Open a conversation, then try again.", failed: true)
      return
    }
    let layout = MSMessageTemplateLayout()
    layout.image = HeartImage.render()
    layout.caption = heart.phrase
    layout.subcaption = "Sent with EverUs"
    // A session of its own keeps this card a bubble of its own, never folded into an earlier one.
    let message = MSMessage(session: MSSession())
    message.layout = layout
    message.summaryText = heart.phrase
    message.url = URL(string: "everus://heart")

    conversation.insert(message) { [weak self] error in
      DispatchQueue.main.async {
        guard let self else { return }
        if error == nil {
          self.model.show("Added to your message. Tap send.", failed: false)
          // The message field is behind the expanded drawer: close it so the card and the send button show.
          DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.requestPresentationStyle(.compact) }
          return
        }
        // The card couldn't be added (Messages refused it): the words alone still can.
        conversation.insertText("\(heart.phrase) ♥") { textError in
          DispatchQueue.main.async {
            if textError == nil {
              self.model.show("Added to your message. Tap send.", failed: false)
              DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.requestPresentationStyle(.compact) }
            } else {
              self.model.show("Couldn't add it to your message. Try again.", failed: true)
            }
          }
        }
      }
    }
  }
}
