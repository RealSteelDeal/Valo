import Foundation
import Capacitor

// Brücke zur Oberfläche für GymMonitor: Standort merken, Status, Ereignisse abholen.
@objc(GymPlugin)
public class GymPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GymPlugin"
    public let jsName = "Gym"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "locate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setGym", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearGym", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAlways", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setSessionActive", returnType: CAPPluginReturnPromise)
    ]

    private var monitor: GymMonitor { GymMonitor.shared }

    override public func load() {
        monitor.onEvent = { [weak self] kind, t in self?.notifyListeners("gym", data: ["kind": kind, "t": t]) }
    }

    @objc func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            var out: [String: Any] = ["auth": self.monitor.authorization, "monitoring": self.monitor.monitoring, "events": NSArray(array: self.monitor.events)]
            if let g = self.monitor.gym { out["gym"] = NSDictionary(dictionary: g) }
            call.resolve(out)
        }
    }

    @objc func locate(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.monitor.locate { loc, error in
                guard let loc = loc else { return call.reject(error ?? "Kein Standort") }
                call.resolve(["lat": loc.coordinate.latitude, "lon": loc.coordinate.longitude, "accuracy": loc.horizontalAccuracy])
            }
        }
    }

    @objc func setGym(_ call: CAPPluginCall) {
        guard let lat = call.getDouble("lat"), let lon = call.getDouble("lon") else { return call.reject("Koordinaten fehlen") }
        let radius = call.getDouble("radius") ?? 150
        let name = call.getString("name") ?? "Studio"
        DispatchQueue.main.async {
            self.monitor.setGym(lat: lat, lon: lon, radius: radius, name: name)
            call.resolve()
        }
    }

    @objc func clearGym(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.monitor.clearGym()
            call.resolve()
        }
    }

    @objc func requestAlways(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.monitor.requestAlways()
            call.resolve()
        }
    }

    @objc func setSessionActive(_ call: CAPPluginCall) {
        monitor.sessionActive = call.getBool("active") ?? false
        call.resolve()
    }
}
