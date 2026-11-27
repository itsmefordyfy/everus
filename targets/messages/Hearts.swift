import SwiftUI
import UIKit

/// The things a heart card can say, in the sender's voice (the same sweet lines as EverUs' heart notifications).
struct HeartCard: Identifiable, Hashable {
  let phrase: String
  var id: String { phrase }

  static let all: [HeartCard] = [
    "Thinking of you.",
    "Sometimes I miss you.",
    "I love you, just because.",
    "You crossed my mind.",
    "Hope your day is kind to you.",
    "Good morning, my love.",
    "Good night, my love.",
  ].map(HeartCard.init(phrase:))
}

/// The picture on a heart card: a rose heart with a soft shine on a blush ground, drawn in code so no image has to ship.
enum HeartImage {
  static func render(size: CGSize = CGSize(width: 600, height: 400)) -> UIImage {
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let renderer = UIGraphicsImageRenderer(size: size, format: format)
    return renderer.image { context in
      let cg = context.cgContext
      UIColor(red: 0.969, green: 0.914, blue: 0.933, alpha: 1).setFill() // blush, #F7E9EE
      cg.fill(CGRect(origin: .zero, size: size))

      let heartWidth = size.height * 0.62
      let rect = CGRect(x: (size.width - heartWidth) / 2, y: size.height * 0.16, width: heartWidth, height: heartWidth * 0.92)
      let path = heartPath(in: rect)

      // A soft red glow behind it, then the heart in a rose-to-red gradient.
      cg.saveGState()
      cg.setShadow(offset: .zero, blur: 40, color: UIColor(red: 1, green: 0.2, blue: 0.33, alpha: 0.55).cgColor)
      UIColor(red: 0.88, green: 0.13, blue: 0.25, alpha: 1).setFill()
      path.fill()
      cg.restoreGState()

      cg.saveGState()
      path.addClip()
      let colors = [UIColor(red: 1, green: 0.48, blue: 0.54, alpha: 1).cgColor, UIColor(red: 0.88, green: 0.13, blue: 0.25, alpha: 1).cgColor] as CFArray
      if let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 1]) {
        cg.drawLinearGradient(gradient, start: CGPoint(x: rect.midX, y: rect.minY), end: CGPoint(x: rect.midX, y: rect.maxY), options: [])
      }
      cg.restoreGState()

      // The shine.
      let shine = UIBezierPath()
      shine.move(to: CGPoint(x: rect.minX + rect.width * 0.22, y: rect.minY + rect.height * 0.28))
      shine.addCurve(
        to: CGPoint(x: rect.minX + rect.width * 0.37, y: rect.minY + rect.height * 0.14),
        controlPoint1: CGPoint(x: rect.minX + rect.width * 0.24, y: rect.minY + rect.height * 0.19),
        controlPoint2: CGPoint(x: rect.minX + rect.width * 0.30, y: rect.minY + rect.height * 0.15)
      )
      shine.lineWidth = rect.width * 0.045
      shine.lineCapStyle = .round
      UIColor.white.withAlphaComponent(0.65).setStroke()
      shine.stroke()
    }
  }

  /// A heart in `rect`, point down (the same outline as the lamp in the app).
  private static func heartPath(in rect: CGRect) -> UIBezierPath {
    func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
      CGPoint(x: rect.minX + rect.width * x / 100, y: rect.minY + rect.height * y / 92)
    }
    let path = UIBezierPath()
    path.move(to: point(50, 90))
    path.addCurve(to: point(4, 27), controlPoint1: point(18, 63), controlPoint2: point(4, 44))
    path.addCurve(to: point(28, 4), controlPoint1: point(4, 13), controlPoint2: point(15, 4))
    path.addCurve(to: point(50, 18), controlPoint1: point(38, 4), controlPoint2: point(46, 9))
    path.addCurve(to: point(72, 4), controlPoint1: point(54, 9), controlPoint2: point(62, 4))
    path.addCurve(to: point(96, 27), controlPoint1: point(85, 4), controlPoint2: point(96, 13))
    path.addCurve(to: point(50, 90), controlPoint1: point(96, 44), controlPoint2: point(82, 63))
    path.close()
    return path
  }
}
