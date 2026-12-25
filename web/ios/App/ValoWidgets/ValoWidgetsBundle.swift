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

enum Brand {
    /// Dunkler Grund wie das Studio-Theme der App; die Akzentfarbe kommt bei der Live-Aktivität aus dem Theme.
    static let surface = Color(red: 0.07, green: 0.08, blue: 0.10)
    static let ink = Color.white
    static let muted = Color.white.opacity(0.68)
    static let track = Color.white.opacity(0.16)
    static let kraft = Color(red: 0.98, green: 0.55, blue: 0.24)
    static let ausdauer = Color(red: 0.36, green: 0.78, blue: 0.62)
}
