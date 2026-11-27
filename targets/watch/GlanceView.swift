import SwiftUI

/// The pages of the glance, in Digital Crown order.
enum GlancePage: Hashable {
  case together, comingUp, today
}

/// Your story at a glance, revised to Apple's "Designing for watchOS" (2026-11-24): a few focused, single-screen pages
/// moved through with the Digital Crown (a vertical page view, watchOS 10's pattern) instead of one long list.
/// 1. Us: the days together, the one figure worth a wrist raise, and the heart lamp, Thinking of you (also the double-tap action).
/// 2. Coming up: the next visit (Long distance, Pro) when there is one, the next anniversary, milestone or birthday as a countdown, and the next planned date.
/// 3. Today: today's question, Send a note (Pro: a locked row on Free), and whether the iPhone can be reached.
/// Each page takes a soft tint of its own through the container background (colour as supporting information); in Always
/// On the tint dims and nothing ticks faster than once a minute.
struct GlanceView: View {
  let snapshot: WatchSnapshot
  let reachable: Bool
  var initialPage: GlancePage = .together
  @State private var page: GlancePage = .together
  @Environment(\.isLuminanceReduced) private var dimmed

  var body: some View {
    TabView(selection: $page) {
      TogetherPage(snapshot: snapshot)
        .tag(GlancePage.together)
        .containerBackground(wash(everUsFill, strength: 0.95), for: .tabView)
      if snapshot.visit != nil || snapshot.next != nil || snapshot.plan != nil {
        ComingUpPage(snapshot: snapshot)
          .tag(GlancePage.comingUp)
          .containerBackground(wash(everUsPlum, strength: 0.95), for: .tabView)
      }
      TodayPage(snapshot: snapshot, reachable: reachable)
        .tag(GlancePage.today)
        .containerBackground(wash(everUsDusk, strength: 0.95), for: .tabView)
    }
    .tabViewStyle(.verticalPage)
    .tint(everUsRose)
    .onAppear { page = initialPage }
  }

  private func wash(_ color: Color, strength: Double) -> AnyGradient {
    color.opacity(dimmed ? strength * 0.35 : strength).gradient
  }
}

// MARK: - Us

/// The couple's names over the days together, a line on the day itself, and the one action that matters most.
struct TogetherPage: View {
  let snapshot: WatchSnapshot
  /// The days figure's size, 44 pt at the default text size and growing or shrinking with the wearer's setting.
  @ScaledMetric(relativeTo: .largeTitle) private var daysSize: CGFloat = 44

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      // Ticks over at midnight without the phone: the Watch counts from the start date itself.
      TimelineView(.everyMinute) { context in hero(now: context.date) }
      Spacer(minLength: 0)
      HeartLampButton(snapshot: snapshot)
    }
    .navigationTitle("EverUs")
    .navigationBarTitleDisplayMode(.inline)
  }

  @ViewBuilder
  private func hero(now: Date) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(snapshot.names.isEmpty ? "Us" : snapshot.names)
        .font(.footnote.weight(.semibold))
        .foregroundStyle(everUsRose)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
      if let start = snapshot.startDate, let days = daysTogether(startDate: start, now: now) {
        Text(formatCount(days))
          .font(.system(size: daysSize, weight: .bold, design: .rounded))
          .monospacedDigit()
          .lineLimit(1)
          .minimumScaleFactor(0.5)
          .contentTransition(.numericText())
        Text(days == 1 ? "day together" : "days together")
          .font(.footnote.weight(.semibold))
          .foregroundStyle(.secondary)
      } else {
        Text("Add the day your story began in EverUs.").font(.footnote).foregroundStyle(.secondary)
      }
      if let today = todaysOccasion(now: now) {
        Label(today.text, systemImage: today.symbol)
          .font(.footnote.weight(.semibold))
          .foregroundStyle(everUsRose)
          .lineLimit(2)
          .padding(.top, 2)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .combine)
    .accessibilityLabel(speech(now: now))
  }

  /// The day itself (an anniversary, a birthday, a milestone): said on the first page, where the wrist raise lands.
  private func todaysOccasion(now: Date) -> (text: String, symbol: String)? {
    guard let next = snapshot.next, let date = parseDay(next.date), daysBetween(now, date) == 0 else { return nil }
    switch next.kind {
    case "anniversary": return ("Happy anniversary", "heart.fill")
    case "birthday": return ("\(next.title) is today", "gift.fill")
    default: return ("Today: \(next.title)", "sparkles")
    }
  }

  private func speech(now: Date) -> String {
    var words = snapshot.names
    if let start = snapshot.startDate, let days = daysTogether(startDate: start, now: now) { words += ", \(days) \(days == 1 ? "day" : "days") together" }
    if let today = todaysOccasion(now: now) { words += ". \(today.text)" }
    return words
  }
}

// MARK: - Coming up

/// The next date worth knowing as a countdown, then the next plan, each in a card on a material.
struct ComingUpPage: View {
  let snapshot: WatchSnapshot
  @ScaledMetric(relativeTo: .title) private var countSize: CGFloat = 34

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 8) {
        if let visit = snapshot.visit, let date = parseDay(visit.date) {
          TimelineView(.everyMinute) { context in
            // A visit date that has passed since the phone last sent is not shown (the next send replaces it).
            let days = daysBetween(context.date, date)
            if days >= 0 { visitCard(visit, days: days) }
          }
        }
        if let next = snapshot.next, let date = parseDay(next.date) {
          TimelineView(.everyMinute) { context in
            nextCard(next, days: daysBetween(context.date, date))
          }
        }
        if let plan = snapshot.plan { planCard(plan) }
      }
    }
    .navigationTitle("Coming up")
    .navigationBarTitleDisplayMode(.inline)
  }

  /// The next time you are together: a countdown like the next date's, with where, when it is known.
  private func visitCard(_ visit: WatchSnapshot.Visit, days: Int) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Label("Next visit", systemImage: "airplane")
        .font(.footnote.weight(.semibold))
        .foregroundStyle(everUsRose)
        .lineLimit(1)
      if days > 1 {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
          Text(formatCount(days))
            .font(.system(size: countSize, weight: .bold, design: .rounded))
            .monospacedDigit()
            .lineLimit(1)
            .minimumScaleFactor(0.6)
          Text("days to go").font(.footnote.weight(.semibold)).foregroundStyle(.secondary)
        }
      } else {
        Text(days == 0 ? "Together today!" : countdownText(days: days))
          .font(.system(size: countSize, weight: .bold, design: .rounded))
          .lineLimit(1)
          .minimumScaleFactor(0.6)
      }
      if let title = visit.title, !title.isEmpty {
        Text(title).font(.footnote).foregroundStyle(.secondary).lineLimit(2)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(10)
    .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    .accessibilityElement(children: .combine)
  }

  private func nextCard(_ next: WatchSnapshot.Next, days: Int) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Label(next.title, systemImage: nextSymbol(next.kind))
        .font(.footnote.weight(.semibold))
        .foregroundStyle(everUsRose)
        .lineLimit(2)
      if days > 1 {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
          Text(formatCount(days))
            .font(.system(size: countSize, weight: .bold, design: .rounded))
            .monospacedDigit()
            .lineLimit(1)
            .minimumScaleFactor(0.6)
          Text("days to go").font(.footnote.weight(.semibold)).foregroundStyle(.secondary)
        }
      } else {
        Text(countdownText(days: days))
          .font(.system(size: countSize, weight: .bold, design: .rounded))
          .lineLimit(1)
          .minimumScaleFactor(0.6)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(10)
    .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    .accessibilityElement(children: .combine)
  }

  private func planCard(_ plan: WatchSnapshot.Plan) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Label("Next date", systemImage: "calendar")
        .font(.footnote.weight(.semibold))
        .foregroundStyle(everUsRose)
      Text(plan.title).font(.headline).lineLimit(2)
      if let when = planWhen(plan.at) { Text(when).font(.footnote).foregroundStyle(.secondary).lineLimit(2) }
      if let place = plan.place, !place.isEmpty {
        Label(place, systemImage: "mappin").font(.footnote).foregroundStyle(.secondary).lineLimit(1)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(10)
    .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    .accessibilityElement(children: .combine)
  }

  private func nextSymbol(_ kind: String) -> String {
    switch kind {
    case "birthday": return "gift.fill"
    case "anniversary": return "heart.fill"
    default: return "sparkles"
    }
  }
}

// MARK: - Today

/// Today's question in words and a symbol, the way to send a note, and how fresh what's shown is.
struct TodayPage: View {
  let snapshot: WatchSnapshot
  let reachable: Bool

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 8) {
        question
        if snapshot.canSend {
          NavigationLink {
            NotesView(snapshot: snapshot)
          } label: {
            Label("Send a note", systemImage: "envelope.fill").frame(maxWidth: .infinity)
          }
          .buttonStyle(PrimaryButtonStyle())
          .disabled(!snapshot.linked)
          .accessibilityHint(snapshot.linked ? "Choose a note to send \(snapshot.partner)" : "Connect your partner in EverUs on your iPhone first")
        } else {
          // Free: a locked row (a lock and "Pro"), not a button that goes nowhere.
          VStack(alignment: .leading, spacing: 4) {
            Label("Send a note · Pro", systemImage: "lock.fill")
              .font(.headline)
              .frame(maxWidth: .infinity, minHeight: 44)
              .background(everUsFill.opacity(0.35), in: RoundedRectangle(cornerRadius: 22, style: .continuous))
            ProNote()
          }
          .accessibilityElement(children: .combine)
          .accessibilityAddTraits(.isStaticText)
        }
        if !snapshot.linked && snapshot.canSend {
          Text("Connect \(snapshot.partner) in EverUs on your iPhone to send things from here.")
            .font(.footnote).foregroundStyle(.secondary)
        }
        if !reachable {
          Label("iPhone not reachable. As of \(Date(timeIntervalSince1970: snapshot.sentAt / 1000).formatted(date: .omitted, time: .shortened)).", systemImage: "iphone.slash")
            .font(.footnote).foregroundStyle(.secondary)
        }
      }
    }
    .navigationTitle("Today")
    .navigationBarTitleDisplayMode(.inline)
  }

  private var question: some View {
    let q = snapshot.question
    let name = snapshot.partner
    let (text, symbol, tint): (String, String, Color) = {
      switch (q.mine, q.partner) {
      case (true, true): return ("You both answered. See it on your iPhone.", "checkmark.circle.fill", .green)
      case (false, true): return ("\(name) answered. Your turn, on your iPhone.", "bubble.left.fill", everUsRose)
      case (true, false): return ("You answered. Waiting for \(name).", "hourglass", .secondary)
      default: return ("A new question is waiting for you both.", "questionmark.bubble.fill", everUsRose)
      }
    }()
    return VStack(alignment: .leading, spacing: 4) {
      Label("Today's question", systemImage: symbol)
        .font(.footnote.weight(.semibold))
        .foregroundStyle(tint)
      Text(text).font(.headline).lineLimit(3)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(10)
    .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    .accessibilityElement(children: .combine)
  }
}

// MARK: - Heart lamp

/// "Thinking of you" as the heart lamp (owner, 2026-11-25: the Watch's button should be the lamp you touch). A glass-heart bulb:
/// touch it and it lights red under the finger, ticks like a heartbeat, and sends the heart through the phone (the same
/// `pulse.send`, so the phone's ten-minute rule and the single push still apply); after a send it keeps glowing and beating
/// for a few seconds, then rests and the caption says how long until another may go. A touch inside the wait only glows.
/// It is still one button, so VoiceOver, Switch Control and the double-tap gesture (watchOS 11) press it like the old one.
struct HeartLampButton: View {
  let snapshot: WatchSnapshot
  @State private var sending = false
  @State private var sentAt: Date?
  @State private var note: String?
  @State private var proNote = false
  #if DEBUG
  /// `-lamplit 1` starts the lamp lit, for Simulator captures (a Watch simulator can't be touched). Compiled out of release builds.
  @State private var glowUntil: Date = UserDefaults.standard.bool(forKey: "lamplit") ? .distantFuture : .distantPast
  #else
  @State private var glowUntil: Date = .distantPast
  #endif
  @Environment(\.isLuminanceReduced) private var dimmed

  /// How long the bulb stays lit after a heart goes (the phone's lamp plays a glow for 5 s).
  private static let glowSeconds: TimeInterval = 5

  var body: some View {
    // Always On: once a minute is enough (the wait reads in minutes); awake, every second for the last minute.
    TimelineView(dimmed ? .periodic(from: .now, by: 60) : .periodic(from: .now, by: 1)) { context in
      let waitLeft = secondsLeft(now: context.date)
      let afterglow = !dimmed && context.date < glowUntil
      VStack(alignment: .leading, spacing: 4) {
        Button {
          Task { await send() }
        } label: {
          HStack(spacing: 8) {
            LampBulb(afterglow: afterglow, dimmed: dimmed, locked: !snapshot.canSend)
            VStack(alignment: .leading, spacing: 0) {
              Text(title(waitLeft: waitLeft)).font(.headline).lineLimit(1).minimumScaleFactor(0.7)
              Text(caption(waitLeft: waitLeft)).font(.footnote).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.7)
            }
            Spacer(minLength: 0)
          }
          .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
          .contentShape(Rectangle())
        }
        .buttonStyle(LampPressStyle())
        .disabled(!snapshot.linked || sending)
        .primaryActionShortcut()
        .accessibilityLabel("Heart lamp")
        .accessibilityValue(title(waitLeft: waitLeft))
        .accessibilityHint(snapshot.linked ? "Touch to send \(snapshot.partner) a heart" : "Connect your partner in EverUs on your iPhone first")
        if proNote { ProNote() }
        if let note { NoteText(text: note) }
      }
    }
  }

  /// Seconds until another heart may go: the phone's time, or the heart just sent from here.
  private func secondsLeft(now: Date) -> Int {
    var ready = snapshot.pulseReadyAt.map { Date(timeIntervalSince1970: $0 / 1000) }
    if let sentAt { ready = max(ready ?? .distantPast, sentAt.addingTimeInterval(600)) }
    return max(0, Int((ready ?? .distantPast).timeIntervalSince(now).rounded(.up)))
  }

  private func title(waitLeft: Int) -> String {
    if sending { return "Sending…" }
    if !snapshot.canSend { return "Thinking of you" }
    return waitLeft > 0 ? "Sent" : "Thinking of you"
  }

  private func caption(waitLeft: Int) -> String {
    if !snapshot.canSend { return "Pro to send" }
    if !snapshot.linked { return "Connect \(snapshot.partner) first" }
    return waitLeft > 0 ? "Next in \(waitText(seconds: waitLeft))" : "Touch the heart"
  }

  private func send() async {
    note = nil
    // Free: the lamp is a glance. Say why, send nothing.
    guard snapshot.canSend else {
      proNote = true
      Haptic.play(.failure)
      return
    }
    proNote = false
    // The inside of the wait only glows: the phone would refuse, and the heart already went.
    if secondsLeft(now: .now) > 0 {
      glowUntil = Date.now.addingTimeInterval(Self.glowSeconds)
      return
    }
    sending = true
    let result = await PhoneLink.shared.send("pulse.send")
    sending = false
    Haptic.answered(result)
    if result.ok {
      sentAt = .now
      glowUntil = Date.now.addingTimeInterval(Self.glowSeconds)
    } else if result.reason == "pro_required" {
      proNote = true
    } else if result.reason == "wait", let seconds = (result.data["waitSeconds"] as? NSNumber)?.intValue {
      sentAt = Date.now.addingTimeInterval(TimeInterval(seconds - 600))
    } else {
      note = result.reason == "unreachable" ? "Open EverUs on your iPhone, then try again." : result.reason == "not_linked" ? "Connect \(snapshot.partner) in EverUs first." : "Couldn’t send. Try again."
    }
  }
}

/// The glass-heart bulb: a soft rose tint with a small filament when dark, vivid red with a glow while a finger is on it or a
/// heart has just gone, beating once a second unless Reduce Motion is on. Never colour alone: the words beside it say the state.
private struct LampBulb: View {
  let afterglow: Bool
  let dimmed: Bool
  /// Free: the bulb never lights, so the lock reads as a lock.
  let locked: Bool
  @Environment(\.isPressed) private var pressed
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var beat = false

  private var lit: Bool { (pressed || afterglow) && !dimmed && !locked }

  var body: some View {
    VStack(spacing: 1) {
      ZStack {
        Image(systemName: "heart.fill")
          .font(.system(size: 34))
          .foregroundStyle(lit ? Color(red: 0.93, green: 0.18, blue: 0.24) : everUsRose.opacity(dimmed ? 0.25 : 0.4))
          .shadow(color: lit ? Color(red: 1, green: 0.25, blue: 0.3).opacity(0.9) : .clear, radius: lit ? 9 : 0)
        Image(systemName: "heart")
          .font(.system(size: 15, weight: .semibold))
          .foregroundStyle(.white.opacity(lit ? 0.95 : 0.5))
      }
      .scaleEffect(lit && beat && !reduceMotion ? 1.08 : 1)
      RoundedRectangle(cornerRadius: 2, style: .continuous)
        .fill(.gray.opacity(0.55))
        .frame(width: 14, height: 5)
    }
    .frame(width: 40)
    .animation(lit && !reduceMotion ? .easeInOut(duration: 0.5).repeatForever(autoreverses: true) : .easeOut(duration: 0.2), value: beat)
    .animation(.easeOut(duration: 0.2), value: lit)
    .onChange(of: lit) { _, isLit in
      beat = isLit
      if isLit { Haptic.play(.click) }
    }
    .accessibilityHidden(true)
  }
}

/// Lets the bulb know the finger is down (`isPressed`) without the button drawing its own fill over it.
private struct LampPressStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .environment(\.isPressed, configuration.isPressed)
  }
}

private struct PressedKey: EnvironmentKey { static let defaultValue = false }
private extension EnvironmentValues {
  var isPressed: Bool {
    get { self[PressedKey.self] }
    set { self[PressedKey.self] = newValue }
  }
}

private extension View {
  /// Double tap (watchOS 11 on Series 9 and later) presses the screen's main button; nothing on earlier watchOS.
  @ViewBuilder
  func primaryActionShortcut() -> some View {
    if #available(watchOS 11.0, *) {
      handGestureShortcut(.primaryAction)
    } else {
      self
    }
  }
}
