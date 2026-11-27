import SwiftUI
import WidgetKit

/// The slice of the phone's snapshot the complication shows (the Watch app saves the whole JSON; extra keys are ignored).
private struct Slice: Decodable {
  struct Next: Decodable { let title: String; let date: String }
  /// The next time together; the phone sends it only to a couple with Plus, so it is absent for Free (and for an older phone app).
  struct Visit: Decodable { let date: String; let title: String? }
  let names: String
  let startDate: String?
  let next: Next?
  let visit: Visit?
}

/// The phone's latest snapshot as the Watch app saved it in the App Group, or nil before the phone has sent one.
private func savedSlice() -> Slice? {
  guard let json = UserDefaults(suiteName: "group.com.fordytechsolutions.everus")?.string(forKey: "snapshot") else { return nil }
  return try? JSONDecoder().decode(Slice.self, from: Data(json.utf8))
}

private let dayFormat: DateFormatter = {
  let formatter = DateFormatter()
  formatter.calendar = Calendar(identifier: .gregorian)
  formatter.locale = Locale(identifier: "en_US_POSIX")
  formatter.dateFormat = "yyyy-MM-dd"
  return formatter
}()

private func daysBetween(_ from: Date, _ to: Date) -> Int {
  Calendar.current.dateComponents([.day], from: Calendar.current.startOfDay(for: from), to: Calendar.current.startOfDay(for: to)).day ?? 0
}

private func count(_ value: Int) -> String {
  let formatter = NumberFormatter()
  formatter.numberStyle = .decimal
  return formatter.string(from: NSNumber(value: value)) ?? String(value)
}

struct ComplicationEntry: TimelineEntry {
  let date: Date
  let names: String
  /// Days together on `date`; nil until the phone has sent a start date.
  let days: Int?
  let nextTitle: String?
  /// Days from `date` to the next anniversary, milestone or birthday.
  let nextIn: Int?

  /// Smart Stack (watchOS 10): a date within three days is worth the top of the stack; otherwise the system decides.
  var relevance: TimelineEntryRelevance? {
    guard let nextIn, nextIn >= 0, nextIn <= 3 else { return nil }
    return TimelineEntryRelevance(score: 80, duration: 60 * 60 * 12)
  }

  var nextLine: String? {
    guard let nextTitle, let nextIn, nextIn >= 0 else { return nil }
    return "\(nextTitle) · \(nextIn == 0 ? "today" : nextIn == 1 ? "tomorrow" : "in \(nextIn) days")"
  }
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> ComplicationEntry {
    ComplicationEntry(date: .now, names: "Mia & Leo", days: 1075, nextTitle: "3rd anniversary", nextIn: 21)
  }

  func getSnapshot(in context: Context, completion: @escaping (ComplicationEntry) -> Void) {
    completion(context.isPreview ? placeholder(in: context) : entries(from: .now).first!)
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<ComplicationEntry>) -> Void) {
    // One entry per day for a week, so the count turns over at midnight with no help from the phone; the Watch app also
    // reloads this when the phone sends something new.
    let calendar = Calendar.current
    let first = entries(from: .now)
    var all = first
    for offset in 1..<7 {
      guard let midnight = calendar.date(byAdding: .day, value: offset, to: calendar.startOfDay(for: .now)) else { continue }
      all.append(contentsOf: entries(from: midnight))
    }
    completion(Timeline(entries: all, policy: .after(calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: .now)) ?? .now.addingTimeInterval(6 * 3600))))
  }

  private func entries(from date: Date) -> [ComplicationEntry] {
    guard let slice = savedSlice() else {
      return [ComplicationEntry(date: date, names: "", days: nil, nextTitle: nil, nextIn: nil)]
    }
    let days = slice.startDate.flatMap { dayFormat.date(from: $0) }.map { max(0, daysBetween($0, date)) }
    let nextIn = slice.next.flatMap { dayFormat.date(from: $0.date) }.map { daysBetween(date, $0) }
    return [ComplicationEntry(date: date, names: slice.names, days: days, nextTitle: slice.next?.title, nextIn: nextIn)]
  }
}

struct ComplicationView: View {
  @Environment(\.widgetFamily) private var family
  let entry: ComplicationEntry

  private var speech: String {
    if let days = entry.days { return "\(count(days)) \(days == 1 ? "day" : "days") together" }
    return "EverUs"
  }

  var body: some View {
    switch family {
    case .accessoryCircular:
      ZStack {
        AccessoryWidgetBackground()
        if let days = entry.days {
          VStack(spacing: 0) {
            Image(systemName: "heart.fill").font(.caption2).widgetAccentable()
            Text(count(days)).font(.headline).minimumScaleFactor(0.5).lineLimit(1)
          }
          .padding(.horizontal, 4)
        } else {
          Image(systemName: "heart.fill").widgetAccentable()
        }
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(speech)
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 1) {
        Text(entry.names.isEmpty ? "EverUs" : entry.names).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
        if let days = entry.days {
          Text("\(count(days)) \(days == 1 ? "day" : "days")").font(.headline).widgetAccentable().lineLimit(1)
          Text(entry.nextLine ?? "together").font(.caption2).lineLimit(1)
        } else {
          Text("Open EverUs").font(.headline)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    case .accessoryCorner:
      Text(entry.days.map { count($0) } ?? "–")
        .font(.title3).bold()
        .widgetLabel(entry.days == nil ? "EverUs" : "days together")
        .accessibilityLabel(speech)
    default:
      Text(entry.days.map { "\(count($0)) days together" } ?? "EverUs")
    }
  }
}

struct EverUsComplication: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "EverUsComplication", provider: Provider()) { entry in
      // Complications are set in SF Compact Rounded on every face.
      ComplicationView(entry: entry).fontDesign(.rounded).containerBackground(.black, for: .widget)
    }
    .configurationDisplayName("EverUs")
    .description("Your days together, and what's next.")
    .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryCorner, .accessoryInline])
  }
}

// MARK: - Next visit (Long distance, EverUs Pro)

/// One day's countdown to the next time together. `daysTo` is nil with no visit to count to: for a Free couple the phone sends none,
/// so the complication stays a quiet "EverUs" (it is never a lock-out and says nothing about the plan).
struct VisitEntry: TimelineEntry {
  let date: Date
  let daysTo: Int?
  let title: String?

  /// Smart Stack: the days before you are together are worth the top of the stack.
  var relevance: TimelineEntryRelevance? {
    guard let daysTo, daysTo >= 0, daysTo <= 3 else { return nil }
    return TimelineEntryRelevance(score: 90, duration: 60 * 60 * 12)
  }

  var speech: String {
    guard let daysTo else { return "EverUs" }
    switch daysTo {
    case 0: return "Together today"
    case 1: return "Together tomorrow"
    default: return "Together in \(count(daysTo)) days"
    }
  }
}

struct VisitProvider: TimelineProvider {
  func placeholder(in context: Context) -> VisitEntry { VisitEntry(date: .now, daysTo: 12, title: nil) }

  func getSnapshot(in context: Context, completion: @escaping (VisitEntry) -> Void) {
    completion(context.isPreview ? placeholder(in: context) : entry(at: .now))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<VisitEntry>) -> Void) {
    // One entry per day for a week, so the count turns over at midnight with no help from the phone.
    let calendar = Calendar.current
    var all = [entry(at: .now)]
    for offset in 1..<7 {
      guard let midnight = calendar.date(byAdding: .day, value: offset, to: calendar.startOfDay(for: .now)) else { continue }
      all.append(entry(at: midnight))
    }
    completion(Timeline(entries: all, policy: .after(calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: .now)) ?? .now.addingTimeInterval(6 * 3600))))
  }

  private func entry(at date: Date) -> VisitEntry {
    guard let visit = savedSlice()?.visit, let day = dayFormat.date(from: visit.date) else { return VisitEntry(date: date, daysTo: nil, title: nil) }
    let days = daysBetween(date, day)
    // A date that has passed since the phone last sent shows the quiet placeholder until the next send.
    return days >= 0 ? VisitEntry(date: date, daysTo: days, title: visit.title) : VisitEntry(date: date, daysTo: nil, title: nil)
  }
}

struct VisitView: View {
  @Environment(\.widgetFamily) private var family
  let entry: VisitEntry

  var body: some View {
    switch family {
    case .accessoryCircular:
      ZStack {
        AccessoryWidgetBackground()
        if let days = entry.daysTo {
          VStack(spacing: 0) {
            if days == 0 {
              Image(systemName: "heart.fill").widgetAccentable()
              Text("Today").font(.caption2).lineLimit(1)
            } else {
              Image(systemName: "airplane").font(.caption2).widgetAccentable()
              Text(count(days)).font(.headline).minimumScaleFactor(0.5).lineLimit(1)
            }
          }
          .padding(.horizontal, 4)
        } else {
          Image(systemName: "heart.fill").widgetAccentable()
        }
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(entry.speech)
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 1) {
        if let days = entry.daysTo {
          Text("Next visit").font(.caption2).foregroundStyle(.secondary).lineLimit(1)
          Text(days == 0 ? "Together today!" : "\(count(days)) \(days == 1 ? "day" : "days") to go").font(.headline).widgetAccentable().lineLimit(1)
          // The Lock Screen is seen by others: no places here, only on the Watch app's own page.
          Text(days == 0 ? "Enjoy every minute" : "until you are together").font(.caption2).lineLimit(1)
        } else {
          Text("EverUs").font(.headline)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .accessibilityElement(children: .combine)
      .accessibilityLabel(entry.speech)
    case .accessoryCorner:
      Text(entry.daysTo.map { $0 == 0 ? "Today" : count($0) } ?? "–")
        .font(.title3).bold()
        .widgetLabel(entry.daysTo == nil ? "EverUs" : "until together")
        .accessibilityLabel(entry.speech)
    default:
      Text(entry.daysTo.map { $0 == 0 ? "Together today!" : "Together in \(count($0)) \($0 == 1 ? "day" : "days")" } ?? "EverUs")
    }
  }
}

struct EverUsVisitComplication: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "EverUsVisitComplication", provider: VisitProvider()) { entry in
      VisitView(entry: entry).fontDesign(.rounded).containerBackground(.black, for: .widget)
    }
    .configurationDisplayName("Next visit")
    .description("Days until you are together again.")
    .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryCorner, .accessoryInline])
  }
}

@main
struct EverUsWidgets: WidgetBundle {
  var body: some Widget {
    EverUsComplication()
    EverUsVisitComplication()
  }
}
