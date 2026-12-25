import Foundation

// Gemeinsamer Bereich von App und Erweiterung (App Group in beiden Entitlements). Darin liegt nur der Stand für das
// Widget „Valo heute“ (WidgetPlugin schreibt, das Widget liest).
enum AppGroup {
    static let id = "group.at.schuetters.trainingslog"
    static let todayKey = "today"
    static let todayWidgetKind = "ValoToday"

    static var defaults: UserDefaults? { UserDefaults(suiteName: id) }
}
