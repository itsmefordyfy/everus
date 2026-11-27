import Foundation
import SwiftUI

/// The brand's muted rose (src/constants/theme.ts `mutedRose`, the dark theme's primary): text and symbols on the Watch's black.
let everUsRose = Color(red: 214 / 255, green: 154 / 255, blue: 169 / 255)
/// The brand burgundy (`primary` in the light theme) as a button fill: it carries white text at 8.6:1.
let everUsFill = Color(red: 113 / 255, green: 59 / 255, blue: 76 / 255)
/// The dark theme's plum surface (`#25212A`, lifted) and a dusk violet: the Coming up and Today pages' tints, so each page
/// of the glance reads as its own place.
let everUsPlum = Color(red: 92 / 255, green: 62 / 255, blue: 104 / 255)
let everUsDusk = Color(red: 64 / 255, green: 72 / 255, blue: 112 / 255)

private let dayFormat: DateFormatter = {
  let formatter = DateFormatter()
  formatter.calendar = Calendar(identifier: .gregorian)
  formatter.locale = Locale(identifier: "en_US_POSIX")
  formatter.dateFormat = "yyyy-MM-dd"
  return formatter
}()

/// A `YYYY-MM-DD` as that day's start in the Watch's own time zone (the phone sends calendar days, not instants).
func parseDay(_ text: String) -> Date? { dayFormat.date(from: text) }

/// Whole calendar days from one day to another (negative when `to` is earlier).
func daysBetween(_ from: Date, _ to: Date, calendar: Calendar = .current) -> Int {
  calendar.dateComponents([.day], from: calendar.startOfDay(for: from), to: calendar.startOfDay(for: to)).day ?? 0
}

/// How many days since the story began; 0 for a start date still ahead.
func daysTogether(startDate: String, now: Date = .now) -> Int? {
  guard let start = parseDay(startDate) else { return nil }
  return max(0, daysBetween(start, now))
}

/// "1,075": grouped digits, in the wearer's own locale.
func formatCount(_ value: Int) -> String {
  let formatter = NumberFormatter()
  formatter.numberStyle = .decimal
  return formatter.string(from: NSNumber(value: value)) ?? String(value)
}

/// "Today", "Tomorrow" or "in 5 days".
func countdownText(days: Int) -> String {
  switch days {
  case ..<0: return "Passed"
  case 0: return "Today"
  case 1: return "Tomorrow"
  default: return "in \(days) days"
  }
}

/// When a planned date is, as words: "Today, 7:30 PM", "Tomorrow, 7:30 PM" or "Sat 28 Nov, 7:30 PM".
func planWhen(_ iso: String, now: Date = .now) -> String? {
  let parser = ISO8601DateFormatter()
  parser.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
  guard let at = parser.date(from: iso) ?? ISO8601DateFormatter().date(from: iso) else { return nil }
  let time = at.formatted(date: .omitted, time: .shortened)
  let calendar = Calendar.current
  if calendar.isDateInToday(at) { return "Today, \(time)" }
  if calendar.isDateInTomorrow(at) { return "Tomorrow, \(time)" }
  return "\(at.formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated))), \(time)"
}

/// "6 min" or "45 sec": how long until another pulse may go.
func waitText(seconds: Int) -> String {
  seconds >= 60 ? "\(Int((Double(seconds) / 60).rounded(.up))) min" : "\(max(1, seconds)) sec"
}
