import WidgetKit
import SwiftUI

// Erweiterung der iPhone-App: Widget „Valo heute“ und die Live-Aktivität der laufenden Einheit.
@main
struct ValoWidgetsBundle: WidgetBundle {
    var body: some Widget {
        TodayWidget()
        WorkoutLiveActivity()
    }
}

extension View {
    /// Ab iOS 17 verlangt WidgetKit einen Container-Hintergrund; davor füllt die Ansicht selbst.
    @ViewBuilder
    func widgetSurface(_ color: Color) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(color, for: .widget)
        } else {
            padding().background(color)
        }
    }
}

extension Color {
    init(_ c: (r: Double, g: Double, b: Double)) {
        self.init(red: c.r, green: c.g, blue: c.b)
    }
}

enum Brand {
    /// Dunkler Grund wie das Studio-Theme der App; Kraft und Ausdauer kommen aus dem Theme (Widget `tint`, Live-Aktivität).
    static let surface = Color(LiveFormat.surface)
    static let ink = Color.white
    static let muted = Color.white.opacity(0.68)
    static let track = Color.white.opacity(0.16)
    /// Studio dunkel (`--primary`, `--info`), solange die App noch keine Farben abgelegt hat
    static let kraft = "#f78730"
    static let ausdauer = "#d1d1cf"
}
