import Foundation
import CoreLocation
import Capacitor

// Standort für die Studio-Erkennung: nur „Beim Verwenden der App“, je Aufruf ein einzelner Wert (requestLocation),
// keine Hintergrundortung, kein „Immer“. Das Modul speichert nichts; die Seite vergleicht den Wert mit dem gemerkten
// Studio-Ort und verwirft ihn (studio.js, place.js).
@objc(PlacePlugin)
public class PlacePlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "PlacePlugin"
    public let jsName = "Place"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "locate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "fullAccuracy", returnType: CAPPluginReturnPromise)
    ]

    private static let timeout: TimeInterval = 15
    private static let purposeKey = "StudioOrt"

    // Alles Folgende nur auf dem Hauptthread (CLLocationManager meldet dort, wo er angelegt wurde).
    private var manager: CLLocationManager?
    private var authCalls: [CAPPluginCall] = []
    private var locateCalls: [CAPPluginCall] = []
    private var locateToken = 0

    private func ready() -> CLLocationManager {
        if let manager { return manager }
        let m = CLLocationManager()
        m.delegate = self
        manager = m
        return m
    }

    private static func name(_ s: CLAuthorizationStatus) -> String {
        switch s {
        case .notDetermined: return "notDetermined"
        case .restricted: return "restricted"
        case .denied: return "denied"
        case .authorizedAlways: return "always"
        case .authorizedWhenInUse: return "whenInUse"
        @unknown default: return "denied"
        }
    }

    private func current(_ m: CLLocationManager) -> [String: Any] {
        ["auth": Self.name(m.authorizationStatus), "precise": m.accuracyAuthorization == .fullAccuracy]
    }

    @objc func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(self.current(self.ready())) }
    }

    @objc func request(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let m = self.ready()
            guard m.authorizationStatus == .notDetermined else {
                call.resolve(self.current(m))
                return
            }
            self.authCalls.append(call)
            m.requestWhenInUseAuthorization()
        }
    }

    @objc func locate(_ call: CAPPluginCall) {
        let precise = call.getBool("precise") ?? false
        DispatchQueue.main.async {
            let m = self.ready()
            let s = m.authorizationStatus
            guard s == .authorizedWhenInUse || s == .authorizedAlways else {
                call.reject("Standort ist nicht erlaubt")
                return
            }
            self.locateCalls.append(call)
            guard self.locateCalls.count == 1 else { return }
            m.desiredAccuracy = precise ? kCLLocationAccuracyBest : kCLLocationAccuracyHundredMeters
            m.requestLocation()
            self.locateToken += 1
            let token = self.locateToken
            DispatchQueue.main.asyncAfter(deadline: .now() + Self.timeout) {
                guard token == self.locateToken, !self.locateCalls.isEmpty else { return }
                m.stopUpdatingLocation()
                self.finishLocate(error: "Standort kam nicht rechtzeitig")
            }
        }
    }

    @objc func fullAccuracy(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let m = self.ready()
            guard m.accuracyAuthorization == .reducedAccuracy else {
                call.resolve(self.current(m))
                return
            }
            m.requestTemporaryFullAccuracyAuthorization(withPurposeKey: Self.purposeKey) { _ in
                DispatchQueue.main.async { call.resolve(self.current(m)) }
            }
        }
    }

    private func finishLocate(location: CLLocation? = nil, error: String = "") {
        locateToken += 1
        let calls = locateCalls
        locateCalls = []
        for call in calls {
            if let location, location.horizontalAccuracy >= 0 {
                call.resolve([
                    "lat": location.coordinate.latitude,
                    "lon": location.coordinate.longitude,
                    "accuracy": location.horizontalAccuracy
                ])
            } else {
                call.reject(error.isEmpty ? "Standort nicht verfügbar" : error)
            }
        }
    }

    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard manager.authorizationStatus != .notDetermined else { return }
        let calls = authCalls
        authCalls = []
        for call in calls { call.resolve(current(manager)) }
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        finishLocate(location: locations.last)
    }

    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        finishLocate(error: "Standort nicht verfügbar")
    }
}
