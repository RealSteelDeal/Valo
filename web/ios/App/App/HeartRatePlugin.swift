import Foundation
import Capacitor

// Brücke zwischen Oberfläche und `HeartRateRecorder` (Pulsgurt über CoreBluetooth). Methoden und
// Ereignisse („hr“ { bpm, t }, „status“ { state, name }) sind seit dem ersten Stand gleich; die Logik
// liegt im Recorder, damit sie unabhängig von der WebView läuft und iOS sie wiederherstellen kann.
@objc(HeartRatePlugin)
public class HeartRatePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HeartRatePlugin"
    public let jsName = "HeartRate"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "connect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "disconnect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startRecording", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopRecording", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getSamples", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise)
    ]

    private let recorder = HeartRateRecorder.shared

    override public func load() {
        // Der Recorder ruft beides auf dem Main-Thread auf, wo Capacitor auch die Listener-Liste führt.
        recorder.onStatus = { [weak self] state, name in
            self?.notifyListeners("status", data: ["state": state, "name": name])
        }
        recorder.onHeartRate = { [weak self] bpm, t in
            self?.notifyListeners("hr", data: ["bpm": bpm, "t": t])
        }
    }

    // Capacitor ändert die Listener-Liste auf seiner Bridge-Queue, notifyListeners liest sie auf main.
    // Beides auf main legen, sonst kann das Abmelden einer Seite während eines Pulswerts abstürzen.
    // keepAlive muss sofort gesetzt sein, weil die Bridge direkt nach dem Aufruf entscheidet, ob sie den Aufruf behält.
    override public func addListener(_ call: CAPPluginCall) {
        call.keepAlive = true
        DispatchQueue.main.async { super.addListener(call) }
    }

    override public func removeListener(_ call: CAPPluginCall) {
        DispatchQueue.main.async { super.removeListener(call) }
    }

    override public func removeAllListeners(_ call: CAPPluginCall) {
        DispatchQueue.main.async { super.removeAllListeners(call) }
    }

    // MARK: Aufrufe aus der App

    @objc func scan(_ call: CAPPluginCall) {
        let seconds = min(max(call.getDouble("seconds") ?? 8, 2), 20)
        recorder.scan(seconds: seconds) { result in
            switch result {
            case .success(let devices): call.resolve(["devices": NSArray(array: devices)])
            case .failure(let e): call.reject(e.message, e.code)
            }
        }
    }

    @objc func connect(_ call: CAPPluginCall) {
        guard let raw = call.getString("id"), let id = UUID(uuidString: raw) else {
            call.reject("Geräte-ID fehlt", "badId")
            return
        }
        recorder.connect(id: id) { call.resolve() }
    }

    @objc func disconnect(_ call: CAPPluginCall) {
        recorder.disconnect { call.resolve() }
    }

    @objc func startRecording(_ call: CAPPluginCall) {
        recorder.startRecording(resume: call.getBool("resume") ?? false) { count in
            call.resolve(["count": count])
        }
    }

    @objc func stopRecording(_ call: CAPPluginCall) {
        recorder.stopRecording { t, bpm in
            call.resolve(["t": NSArray(array: t), "bpm": NSArray(array: bpm)])
        }
    }

    @objc func getSamples(_ call: CAPPluginCall) {
        recorder.samples(since: call.getInt("since") ?? 0) { t, bpm, count in
            call.resolve(["t": NSArray(array: t), "bpm": NSArray(array: bpm), "count": count])
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        recorder.status { state, recording, count in
            call.resolve(["state": state, "recording": recording, "count": count])
        }
    }
}
