#if canImport(ActivityKit)
import ActivityKit
import Foundation

// Daten der Live-Aktivität „Einheit läuft“ (Sperrbildschirm, Dynamic Island). Mitglied der App und der Erweiterung.
// Nur Routine, Schritt, Zeiten und – abschaltbar – der eigene Puls; zusammen weit unter Apples Grenze von 4 KB.
@available(iOS 16.2, *)
struct WorkoutActivityAttributes: ActivityAttributes {
    /// Texte kommen fertig aus der Web-Seite (liveActivity.js); neue Felder nur optional, damit eine Aktivität aus einem
    /// älteren App-Stand lesbar bleibt.
    struct ContentState: Codable, Hashable {
        /// Übung, Gerät bzw. Block, der dran ist
        var step: String
        /// „Satz 2 von 3“ bzw. der Teil der Einheit
        var detail: String?
        /// „4/9“
        var count: String?
        /// run | rest | timer | hold | paused | done
        var mode: String
        /// Zeile über dem Namen und über der Zeit; `…Over` gilt, sobald die Zeit um ist
        var lead: String?
        var cap: String?
        var leadOver: String?
        var capOver: String?
        /// Beginn der Laufzeit, schon um Pausen bereinigt; nil, wenn die Uhr steht
        var startedAt: Date?
        /// Anfang und Ende von Pause bzw. Timer
        var beganAt: Date?
        var endsAt: Date?
        /// Feste Sekunden, wenn die Uhr steht
        var elapsed: Int
        var bpm: Int?
        var zone: String?
    }

    var title: String
    var accentHex: String
}
#endif
