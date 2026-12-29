import Foundation

// Stand für das Widget „Valo heute“, wie ihn die Web-Seite ablegt (web/src/lib/widgetData.js), und die Entscheidung,
// was das Widget an einem Tag zeigt. Rein (nur Foundation), geprüft in ios/checks/main.swift.
struct WidgetPayload: Codable, Equatable {
    struct Day: Codable, Equatable {
        var date: String
        var time: String
        var title: String
        var kind: String
        var bonus: Bool?
    }

    struct Week: Codable, Equatable {
        var start: String
        var end: String
        var kraft: Int
        var kraftSoll: Int
        var min: Int
        var minSoll: Int
    }

    /// Farben der Ringe in der App (Hex)
    struct Tint: Codable, Equatable {
        var kraft: String
        var ausdauer: String
    }

    var v: Int
    var at: String
    var days: [Day]
    var done: String
    var week: Week?
    var tint: Tint?

    static func decode(_ json: String?) -> WidgetPayload? {
        guard let data = json?.data(using: .utf8) else { return nil }
        guard let p = try? JSONDecoder().decode(WidgetPayload.self, from: data), p.v == 1 else { return nil }
        return p
    }
}

enum WidgetToday: Equatable {
    /// Kein Stand (abgemeldet, nie geöffnet) oder älter als die abgelegten Tage: „Valo öffnen“
    case open
    /// Heute geplant und noch offen
    case today(WidgetPayload.Day)
    /// Heute erledigt, dazu der nächste Termin (`when` = „Morgen 07:30“)
    case done(WidgetPayload.Day, next: WidgetPayload.Day?, when: String)
    /// Heute nichts geplant, nächster Termin
    case next(WidgetPayload.Day, when: String)
    /// Heute und in den nächsten Tagen nichts geplant
    case free
}

enum WidgetLogic {
    static let covers = 8
    private static let dayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"]

    static var calendar: Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone.current
        return c
    }

    static func key(_ date: Date, calendar: Calendar = WidgetLogic.calendar) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    static func date(_ key: String, calendar: Calendar = WidgetLogic.calendar) -> Date? {
        let p = key.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return nil }
        return calendar.date(from: DateComponents(year: p[0], month: p[1], day: p[2]))
    }

    /// Kalendertag `days` Tage nach `key`.
    static func shift(_ key: String, by days: Int, calendar: Calendar = WidgetLogic.calendar) -> String? {
        guard let d = date(key, calendar: calendar), let moved = calendar.date(byAdding: .day, value: days, to: d) else { return nil }
        return self.key(moved, calendar: calendar)
    }

    /// Was zeigt das Widget am Tag `today` (Schlüssel JJJJ-MM-TT)? Die Schlüssel sortieren wie die Tage.
    static func view(_ payload: WidgetPayload?, today: String, calendar: Calendar = WidgetLogic.calendar) -> WidgetToday {
        guard let payload, let from = isoDay(payload.at, calendar: calendar) ?? date(String(payload.at.prefix(10)), calendar: calendar),
              let last = calendar.date(byAdding: .day, value: covers - 1, to: from) else { return .open }
        if today > key(last, calendar: calendar) { return .open }
        let next = payload.days.first(where: { $0.date > today })
        let when = next.map { self.when($0, today: today, calendar: calendar) } ?? ""
        if let day = payload.days.first(where: { $0.date == today }) {
            return payload.done == today ? .done(day, next: next, when: when) : .today(day)
        }
        return next.map { .next($0, when: when) } ?? .free
    }

    /// „Morgen 07:30“ bzw. „Mo 07:30“
    private static func when(_ day: WidgetPayload.Day, today: String, calendar: Calendar) -> String {
        if day.date == shift(today, by: 1, calendar: calendar) { return join("Morgen", day.time) }
        let weekday = date(day.date, calendar: calendar).map { calendar.component(.weekday, from: $0) } ?? 1
        return join(dayShort[(weekday - 1) % 7], day.time)
    }

    static func join(_ a: String, _ b: String, _ sep: String = " ") -> String {
        [a, b].filter { !$0.isEmpty }.joined(separator: sep)
    }

    /// Stand zum Soll in einer Zeile: „Kraft 1/2 · 45/90 min“
    static func weekLine(_ w: WidgetPayload.Week) -> String {
        join(w.kraftSoll > 0 ? "Kraft \(w.kraft)/\(w.kraftSoll)" : "", w.minSoll > 0 ? "\(w.min)/\(w.minSoll) min" : "", " · ")
    }

    /// `at` ist ein ISO-Zeitpunkt in UTC; der Tag zählt in der Zeitzone des Geräts.
    private static func isoDay(_ iso: String, calendar: Calendar) -> Date? {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        guard let d = f.date(from: iso) else { return nil }
        return calendar.startOfDay(for: d)
    }

    /// Stand zum Soll nur in seiner Woche; danach beginnt die Anzeige bei null mit demselben Soll.
    static func week(_ payload: WidgetPayload?, today: String) -> WidgetPayload.Week? {
        guard var w = payload?.week else { return nil }
        if today > w.end {
            w.kraft = 0
            w.min = 0
        }
        return w
    }

    static func part(_ value: Int, of goal: Int) -> Double {
        goal > 0 ? Swift.min(1, Double(Swift.max(0, value)) / Double(goal)) : 0
    }

    /// Zeitpunkte, an denen das Widget neu rechnet: jetzt und jede Mitternacht der abgedeckten Tage.
    static func refreshDates(from now: Date, calendar: Calendar = WidgetLogic.calendar) -> [Date] {
        var out = [now]
        let start = calendar.startOfDay(for: now)
        for i in 1...covers {
            if let d = calendar.date(byAdding: .day, value: i, to: start) { out.append(d) }
        }
        return out
    }
}
