import WidgetKit
import SwiftUI

// Widget „Valo heute“ (klein und mittel): Routine und Uhrzeit von heute bzw. der nächste Termin, in der mittleren
// Größe dazu der Stand zum Soll der Woche. Liest nur den Stand, den die App im gemeinsamen Bereich ablegt; für
// andere sichtbar, deshalb ohne jede Angabe zu Körper oder Gesundheit.
struct TodayEntry: TimelineEntry {
    let date: Date
    let view: WidgetToday
    let week: WidgetPayload.Week?
}

struct TodayProvider: TimelineProvider {
    private func entry(at date: Date, payload: WidgetPayload?) -> TodayEntry {
        let today = WidgetLogic.key(date)
        return TodayEntry(date: date, view: WidgetLogic.view(payload, today: today), week: WidgetLogic.week(payload, today: today))
    }

    private func load() -> WidgetPayload? {
        WidgetPayload.decode(AppGroup.defaults?.string(forKey: AppGroup.todayKey))
    }

    func placeholder(in context: Context) -> TodayEntry {
        TodayEntry(
            date: Date(),
            view: .today(WidgetPayload.Day(date: "", time: "16:00", title: "Ganzkörper · Kraft", kind: "kraft", bonus: false), done: false),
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
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct TodayWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: TodayEntry

    var body: some View {
        HStack(alignment: .center, spacing: 14) {
            plan
            if family == .systemMedium, let week = entry.week {
                Spacer(minLength: 0)
                WeekRingsView(week: week)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .widgetSurface(Brand.surface)
    }

    private var lines: (head: String, title: String, sub: String, kind: String) {
        switch entry.view {
        case .open:
            return ("Valo", "Valo öffnen", "Dann steht hier dein Plan.", "")
        case let .today(day, done):
            return (done ? "Heute erledigt" : "Heute \(day.time)", day.title, done ? "" : (day.kind == "ausdauer" ? "Ausdauer" : "Kraft"), day.kind)
        case let .next(day, label):
            return ("Heute frei", day.title, "\(label) \(day.time)", day.kind)
        case .free:
            return ("Heute frei", "Kein Termin geplant", "", "")
        }
    }

    private var plan: some View {
        let l = lines
        return VStack(alignment: .leading, spacing: 4) {
            Text(l.head)
                .font(.caption.weight(.semibold))
                .foregroundColor(l.kind == "ausdauer" ? Brand.ausdauer : Brand.kraft)
            Text(l.title)
                .font(.headline)
                .foregroundColor(Brand.ink)
                .lineLimit(3)
                .minimumScaleFactor(0.8)
            if !l.sub.isEmpty {
                Text(l.sub)
                    .font(.caption)
                    .foregroundColor(Brand.muted)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

struct WeekRingsView: View {
    let week: WidgetPayload.Week

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if week.kraftSoll > 0 {
                row(color: Brand.kraft, part: WidgetLogic.part(week.kraft, of: week.kraftSoll), text: "Kraft \(week.kraft)/\(week.kraftSoll)")
            }
            if week.minSoll > 0 {
                row(color: Brand.ausdauer, part: WidgetLogic.part(week.min, of: week.minSoll), text: "Ausdauer \(week.min)/\(week.minSoll) min")
            }
        }
    }

    private func row(color: Color, part: Double, text: String) -> some View {
        HStack(spacing: 8) {
            ZStack {
                Circle().stroke(Brand.track, lineWidth: 5)
                Circle().trim(from: 0, to: part).stroke(color, style: StrokeStyle(lineWidth: 5, lineCap: .round)).rotationEffect(.degrees(-90))
            }
            .frame(width: 30, height: 30)
            Text(text)
                .font(.caption.weight(.medium))
                .foregroundColor(Brand.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .accessibilityElement(children: .combine)
    }
}
