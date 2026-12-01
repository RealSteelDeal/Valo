import Foundation
import CoreLocation
import UserNotifications

// Studio-Erkennung über die Regionsüberwachung von iOS (Geofence). Läuft auch, wenn die App
// beendet ist: iOS startet sie beim Betreten/Verlassen kurz im Hintergrund. Deshalb lebt der
// Delegate hier (Start in AppDelegate) und nicht im Plugin, das erst mit der Oberfläche lädt.
// Ereignisse werden gespeichert; die Oberfläche holt sie beim Öffnen ab.
final class GymMonitor: NSObject, CLLocationManagerDelegate {
    static let shared = GymMonitor()
    static let regionId = "tl.gym"
    private static let gymKey = "tl.gym"
    private static let eventsKey = "tl.gym.events"
    private static let activeKey = "tl.gym.sessionActive"
    private static let minEnterGap: TimeInterval = 30 * 60

    private let manager = CLLocationManager()
    private let defaults = UserDefaults.standard
    var onEvent: ((String, Int) -> Void)?
    private var pendingLocate: ((CLLocation?, String?) -> Void)?

    private override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyBest
    }

    var gym: [String: Any]? { defaults.dictionary(forKey: Self.gymKey) }

    var authorization: String {
        switch manager.authorizationStatus {
        case .authorizedAlways: return "always"
        case .authorizedWhenInUse: return "whenInUse"
        case .denied, .restricted: return "denied"
        default: return "notDetermined"
        }
    }

    var monitoring: Bool { manager.monitoredRegions.contains { $0.identifier == Self.regionId } }

    var sessionActive: Bool {
        get { defaults.bool(forKey: Self.activeKey) }
        set { defaults.set(newValue, forKey: Self.activeKey) }
    }

    func locate(_ done: @escaping (CLLocation?, String?) -> Void) {
        pendingLocate = done
        if manager.authorizationStatus == .notDetermined { manager.requestWhenInUseAuthorization() }
        manager.requestLocation()
    }

    func requestAlways() { manager.requestAlwaysAuthorization() }

    func setGym(lat: Double, lon: Double, radius: Double, name: String) {
        defaults.set(["lat": lat, "lon": lon, "radius": radius, "name": name], forKey: Self.gymKey)
        stopMonitoring()
        let r = min(max(radius, 100), manager.maximumRegionMonitoringDistance)
        let region = CLCircularRegion(center: CLLocationCoordinate2D(latitude: lat, longitude: lon), radius: r, identifier: Self.regionId)
        region.notifyOnEntry = true
        region.notifyOnExit = true
        manager.startMonitoring(for: region)
    }

    func clearGym() {
        stopMonitoring()
        defaults.removeObject(forKey: Self.gymKey)
        defaults.removeObject(forKey: Self.eventsKey)
    }

    private func stopMonitoring() {
        for r in manager.monitoredRegions where r.identifier == Self.regionId { manager.stopMonitoring(for: r) }
    }

    /// Gespeicherte Ereignisse [{ kind, t }], die neuesten zuletzt (höchstens 20).
    var events: [[String: Any]] { defaults.array(forKey: Self.eventsKey) as? [[String: Any]] ?? [] }

    private func record(_ kind: String) -> Bool {
        let now = Date()
        var list = events
        if kind == "enter", let last = list.last(where: { $0["kind"] as? String == "enter" }), let t = last["t"] as? Int,
           now.timeIntervalSince1970 - Double(t) / 1000 < Self.minEnterGap {
            return false
        }
        let t = Int(now.timeIntervalSince1970 * 1000)
        list.append(["kind": kind, "t": t])
        defaults.set(Array(list.suffix(20)), forKey: Self.eventsKey)
        DispatchQueue.main.async { self.onEvent?(kind, t) }
        return true
    }

    private func notify(_ title: String, _ body: String) {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        let req = UNNotificationRequest(identifier: "tl.gym.\(Int(Date().timeIntervalSince1970))", content: content, trigger: nil)
        UNUserNotificationCenter.current().add(req)
    }

    // MARK: CLLocationManagerDelegate

    func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) {
        guard region.identifier == Self.regionId, record("enter"), !sessionActive else { return }
        let name = gym?["name"] as? String ?? "Studio"
        notify("Im \(name)", "Einheit starten? Tippen, um den Trainingslog zu öffnen.")
    }

    func locationManager(_ manager: CLLocationManager, didExitRegion region: CLRegion) {
        guard region.identifier == Self.regionId, record("exit"), sessionActive else { return }
        let name = gym?["name"] as? String ?? "Studio"
        notify("\(name) verlassen", "Die Trainingszeit ist beim Verlassen angehalten. Tippen, um die Einheit abzuschließen.")
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        pendingLocate?(locations.last, nil)
        pendingLocate = nil
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        pendingLocate?(nil, error.localizedDescription)
        pendingLocate = nil
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if pendingLocate != nil, manager.authorizationStatus == .authorizedWhenInUse || manager.authorizationStatus == .authorizedAlways {
            manager.requestLocation()
        }
    }
}
