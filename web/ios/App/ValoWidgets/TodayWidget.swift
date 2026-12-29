import WidgetKit
import SwiftUI

// Widget „Valo heute“: Routine und Uhrzeit von heute bzw. der nächste Termin und der Stand zum Soll der Woche, für den
// Home-Bildschirm (klein, mittel) und den Sperrbildschirm (rechteckig, rund, Zeile über der Uhr; TodayLockWidget.swift). Liest nur den Stand, den die App im gemeinsamen Bereich ablegt; für
// andere sichtbar, deshalb ohne jede Angabe zu Körper oder Gesundheit.
struct TodayEntry: TimelineEntry {
    let date: Date
    let view: WidgetToday
    let week: WidgetPayload.Week?
    var tint: WidgetPayload.Tint?

    var kraft: Color { Color(LiveFormat.accent(tint?.kraft ?? Brand.kraft)) }
    var ausdauer: Color { Color(LiveFormat.accent(tint?.ausdauer ?? Brand.ausdauer)) }
}

struct TodayProvider: TimelineProvider {
    private func entry(at date: Date, payload: WidgetPayload?) -> TodayEntry {
        let today = WidgetLogic.key(date)
        return TodayEntry(date: date, view: WidgetLogic.view(payload, today: today), week: WidgetLogic.week(payload, today: today), tint: payload?.tint)
    }

    private func load() -> WidgetPayload? {
        WidgetPayload.decode(AppGroup.defaults?.string(forKey: AppGroup.todayKey))
    }

    func placeholder(in context: Context) -> TodayEntry {
        TodayEntry(
            date: Date(),
            view: .today(WidgetPayload.Day(date: "", time: "16:00", title: "Ganzkörper · Kraft", kind: "kraft", bonus: false)),
            week: WidgetPayload.Week(start: "", end: "", kraft: 1, kraftSoll: 2, min: 45, minSoll: 90)
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (TodayEntry) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : entry(at: Date(), payload: load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TodayEntry>) -> Void) {
        let payload = load()
        let dates = WidgetLogic.refreshDates(from: Date())
        completion(Timeline(entries: dates.map { entry(at: $0, payload: payload) }, policy: .atEnd))
    }
}

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: AppGroup.todayWidgetKind, provider: TodayProvider()) { entry in
            TodayWidgetView(entry: entry)
        }
        .configurationDisplayName("Valo heute")
        .description("Deine Routine von heute und der Stand der Woche.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}

/// Die Worte zu einem Stand, gleich für alle Größen
struct TodayLines {
    var head: String
    var title: String
    var sub: String = ""
    var kind: String = ""

    init(_ view: WidgetToday) {
        switch view {
        case .open:
            head = "Valo"
            title = "Valo öffnen"
            sub = "Dann steht hier dein Plan."
        case let .today(day):
            head = WidgetLogic.join("Heute", day.time)
            title = day.title
            let word = day.kind == "ausdauer" ? "Ausdauer" : "Kraft"
            sub = WidgetLogic.join(day.title.contains(word) ? "" : word, day.bonus == true ? "Bonus" : "", " · ")
            kind = day.kind
        case let .done(day, next, when):
            head = "Heute erledigt"
            title = day.title
            sub = next == nil ? "" : "Als Nächstes: \(when)"
            kind = day.kind
        case let .next(day, when):
            head = "Heute frei"
            title = day.title
            sub = when
            kind = day.kind
        case .free:
            head = "Heute frei"
            title = "Kein Termin geplant"
        }
    }
}

struct TodayWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: TodayEntry

    var body: some View {
        switch family {
        case .accessoryRectangular: TodayRectangle(entry: entry).lockSurface()
        case .accessoryCircular: WeekCircle(week: entry.week).lockSurface()
        case .accessoryInline: TodayInline(entry: entry).lockSurface()
        default: home.widgetSurface(Brand.surface)
        }
    }

    private var home: some View {
        HStack(alignment: .center, spacing: 14) {
            if family == .systemMedium {
                plan
                if let week = entry.week {
                    Spacer(minLength: 0)
                    WeekRingsView(entry: entry, week: week)
                }
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    plan
                    Spacer(minLength: 6)
                    if let week = entry.week {
                        WeekBars(entry: entry, week: week)
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private var plan: some View {
        let l = TodayLines(entry.view)
        return VStack(alignment: .leading, spacing: 3) {
            Text(l.head)
                .font(.subheadline.weight(.semibold))
                .foregroundColor(l.kind == "ausdauer" ? entry.ausdauer : entry.kraft)
                .lineLimit(1)
                .widgetAccentable()
            Text(l.title)
                .font(.headline)
                .foregroundColor(Brand.ink)
                .lineLimit(2)
                .minimumScaleFactor(0.8)
            if !l.sub.isEmpty {
                Text(l.sub)
                    .font(.caption)
                    .foregroundColor(Brand.muted)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Klein: der Stand der Woche nebeneinander, damit darüber ein zweizeiliger Name Platz hat
struct WeekBars: View {
    let entry: TodayEntry
    let week: WidgetPayload.Week

    var body: some View {
        HStack(spacing: 10) {
            if week.kraftSoll > 0 {
                bar(color: entry.kraft, part: WidgetLogic.part(week.kraft, of: week.kraftSoll), text: "Kraft \(week.kraft)/\(week.kraftSoll)")
            }
            if week.minSoll > 0 {
                bar(color: entry.ausdauer, part: WidgetLogic.part(week.min, of: week.minSoll), text: "\(week.min)/\(week.minSoll) min")
                    .accessibilityLabel("Ausdauer \(week.min)/\(week.minSoll) min")
            }
        }
    }

    private func bar(color: Color, part: Double, text: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(text).font(.caption2.weight(.medium)).foregroundColor(Brand.ink).lineLimit(1).minimumScaleFactor(0.8)
            Capsule().fill(Brand.track).frame(height: 4)
                .overlay(alignment: .leading) {
                    GeometryReader { g in
                        Capsule().fill(color).frame(width: g.size.width * part).widgetAccentable()
                    }
                }
        }
        .accessibilityElement(children: .combine)
    }
}

struct WeekRingsView: View {
    let entry: TodayEntry
    let week: WidgetPayload.Week

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if week.kraftSoll > 0 {
                row(color: entry.kraft, part: WidgetLogic.part(week.kraft, of: week.kraftSoll), name: "Kraft", value: "\(week.kraft)/\(week.kraftSoll)")
            }
            if week.minSoll > 0 {
                row(color: entry.ausdauer, part: WidgetLogic.part(week.min, of: week.minSoll), name: "Ausdauer", value: "\(week.min)/\(week.minSoll) min")
            }
        }
    }

    private func row(color: Color, part: Double, name: String, value: String) -> some View {
        HStack(spacing: 10) {
            WeekRing(part: part, color: color, track: Brand.track, width: 5)
                .overlay {
                    if part >= 1 {
                        Image(systemName: "checkmark").font(.caption2.weight(.bold)).foregroundColor(color).widgetAccentable()
                    }
                }
                .frame(width: 36, height: 36)
            VStack(alignment: .leading, spacing: 0) {
                Text(name).font(.caption).foregroundColor(Brand.muted)
                Text(value).font(.subheadline.monospacedDigit().weight(.semibold)).foregroundColor(Brand.ink)
            }
            .lineLimit(1)
            .minimumScaleFactor(0.8)
        }
        .accessibilityElement(children: .combine)
    }
}

struct WeekRing: View {
    let part: Double
    let color: Color
    let track: Color
    let width: CGFloat

    var body: some View {
        ZStack {
            Circle().stroke(track, lineWidth: width)
            Circle().trim(from: 0, to: part)
                .stroke(color, style: StrokeStyle(lineWidth: width, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .widgetAccentable()
        }
        .padding(width / 2)
    }
}
