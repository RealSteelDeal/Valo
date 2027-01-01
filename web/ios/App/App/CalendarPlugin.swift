import Foundation
import EventKit
import Capacitor

// Kalender beim Planen der Woche: Die Seite bekommt nur Beginn und Ende belegter Zeiten, nie Titel, Ort oder
// Teilnehmer (gelesen wird nur die eigene Zusage). Das Modul speichert und protokolliert nichts. Nicht belegt sind ganztägige, abgesagte, selbst abgelehnte
// und als „frei“ markierte Einträge. Überschneidungen und Vorschläge rechnet calendar.js.
@objc(CalendarPlugin)
public class CalendarPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CalendarPlugin"
    public let jsName = "Calendar"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "busy", returnType: CAPPluginReturnPromise)
    ]

    private static let maxDays: Double = 31
    private let store = EKEventStore()
    private let queue = DispatchQueue(label: "at.schuetters.valo.calendar", qos: .userInitiated)

    private static func auth() -> String {
        let status = EKEventStore.authorizationStatus(for: .event)
        if status == .notDetermined { return "prompt" }
        if #available(iOS 17.0, *) {
            return status == .fullAccess ? "granted" : "denied"
        }
        return status == .authorized ? "granted" : "denied"
    }

    @objc func status(_ call: CAPPluginCall) {
        call.resolve(["auth": Self.auth()])
    }

    @objc func request(_ call: CAPPluginCall) {
        let done: (Bool, Error?) -> Void = { _, _ in call.resolve(["auth": Self.auth()]) }
        if #available(iOS 17.0, *) {
            store.requestFullAccessToEvents(completion: done)
        } else {
            store.requestAccess(to: .event, completion: done)
        }
    }

    @objc func busy(_ call: CAPPluginCall) {
        guard let from = call.getDouble("from"), let to = call.getDouble("to"), to > from, to - from <= Self.maxDays * 86_400_000 else {
            call.reject("Zeitraum ungültig")
            return
        }
        guard Self.auth() == "granted" else {
            call.reject("Kalender ist nicht erlaubt")
            return
        }
        // events(matching:) wartet auf die Datenbank, deshalb nicht auf dem Hauptthread
        queue.async {
            let range = self.store.predicateForEvents(
                withStart: Date(timeIntervalSince1970: from / 1000),
                end: Date(timeIntervalSince1970: to / 1000),
                calendars: nil
            )
            let busy = self.store.events(matching: range).filter(Self.blocks).compactMap { event -> [String: Double]? in
                guard let start = event.startDate, let end = event.endDate else { return nil }
                return ["start": start.timeIntervalSince1970 * 1000, "end": end.timeIntervalSince1970 * 1000]
            }
            call.resolve(["busy": busy])
        }
    }

    private static func blocks(_ event: EKEvent) -> Bool {
        if event.isAllDay || event.status == .canceled || event.availability == .free { return false }
        let own = event.attendees?.first { $0.isCurrentUser }
        return own?.participantStatus != .declined
    }
}
