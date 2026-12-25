#if canImport(ActivityKit)
import ActivityKit
import Foundation

// Daten der Live-Aktivität „Einheit läuft“ (Sperrbildschirm, Dynamic Island). Mitglied der App und der Erweiterung.
// Nur Routine, Schritt, Zeiten und – abschaltbar – der eigene Puls; zusammen weit unter Apples Grenze von 4 KB.
@available(iOS 16.2, *)
struct WorkoutActivityAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var step: String
        /// run | rest | timer | hold | paused
        var mode: String
        var label: String
        /// Beginn der Laufzeit, schon um Pausen bereinigt; nil, wenn die Uhr steht
        var startedAt: Date?
        /// Ende von Pause bzw. Timer
        var endsAt: Date?
        /// Dauer in Sekunden, wenn die Uhr steht
        var elapsed: Int
        var bpm: Int?
        var zone: String?
    }

    var title: String
    var accentHex: String
}
#endif
