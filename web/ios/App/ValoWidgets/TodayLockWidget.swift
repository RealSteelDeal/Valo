import WidgetKit
import SwiftUI

// „Valo heute“ auf dem Sperrbildschirm (29. 12. 2026). iOS färbt hier alles einfarbig ein, Farben tragen deshalb keine
// Bedeutung: Rangfolge nur über Größe, Gewicht und Helligkeit.

/// Unter der Uhr, rechteckig: Termin, Routine, Stand der Woche
struct TodayRectangle: View {
    let entry: TodayEntry

    var body: some View {
        let l = lines
        VStack(alignment: .leading, spacing: 1) {
            Text(l.0).font(.headline).lineLimit(1).minimumScaleFactor(0.8).widgetAccentable()
            Text(l.1).font(.subheadline).lineLimit(1).minimumScaleFactor(0.8)
            if let week = entry.week {
                Text(WidgetLogic.weekLine(week)).font(.caption).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    private var lines: (String, String) {
        switch entry.view {
        case let .next(day, when): return (when, day.title)
        case let .done(_, next, when): return ("Heute erledigt", next == nil ? "" : "Danach: \(when)")
        default:
            let l = TodayLines(entry.view)
            return (l.head, l.title)
        }
    }
}

/// Unter der Uhr, rund: zwei Ringe wie auf Start, außen Kraft, innen Ausdauer; in der Mitte die Einheiten Kraft
struct WeekCircle: View {
    let week: WidgetPayload.Week?

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            if let week, week.kraftSoll > 0, week.minSoll > 0 {
                ring(WidgetLogic.part(week.kraft, of: week.kraftSoll)).padding(3)
                ring(WidgetLogic.part(week.min, of: week.minSoll)).padding(12)
                middle("\(week.kraft)/\(week.kraftSoll)")
            } else if let week {
                ring(week.kraftSoll > 0 ? WidgetLogic.part(week.kraft, of: week.kraftSoll) : WidgetLogic.part(week.min, of: week.minSoll)).padding(3)
                middle(week.kraftSoll > 0 ? "\(week.kraft)/\(week.kraftSoll)" : "\(week.min)\nmin")
            } else {
                Image(systemName: "dumbbell.fill")
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(week.map(label) ?? "Valo")
    }

    private func label(_ w: WidgetPayload.Week) -> String {
        WidgetLogic.join(w.kraftSoll > 0 ? "Kraft \(w.kraft) von \(w.kraftSoll)" : "", w.minSoll > 0 ? "Ausdauer \(w.min) von \(w.minSoll) Minuten" : "", ", ")
    }

    private func ring(_ part: Double) -> some View {
        WeekRing(part: part, color: .primary, track: .primary.opacity(0.25), width: 6)
    }

    private func middle(_ text: String) -> some View {
        Text(text).font(.caption.monospacedDigit().weight(.semibold)).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.7).padding(18)
    }
}

/// Zeile über der Uhr
struct TodayInline: View {
    let entry: TodayEntry

    var body: some View {
        switch entry.view {
        case let .today(day): Text(WidgetLogic.join(day.time, day.title))
        case let .next(day, when): Text(WidgetLogic.join(when, day.title))
        case let .done(_, next, when): Text(next == nil ? "Heute erledigt" : "Erledigt, dann \(when)")
        case .open: Text("Valo öffnen")
        case .free: Text("Kein Termin geplant")
        }
    }
}

extension View {
    /// Der Sperrbildschirm zeichnet den Grund selbst; `privacySensitive` verdeckt den Inhalt, wenn man in iOS Widgets
    /// am gesperrten iPhone verbirgt.
    @ViewBuilder
    func lockSurface() -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            privacySensitive().containerBackground(.clear, for: .widget)
        } else {
            privacySensitive()
        }
    }
}
