import Foundation
import UIKit
import Capacitor
import CoreBluetooth

// Pulsgurt (Bluetooth Heart Rate Service 0x180D, Messwert 0x2A37) direkt über CoreBluetooth.
// Akku: Benachrichtigungen statt Abfragen, Suche nur auf Wunsch und befristet, Wiederverbinden
// über die gemerkte Geräte-ID (ohne Suche). Aufgezeichnet wird nativ, auch bei gesperrtem
// Bildschirm (UIBackgroundModes bluetooth-central); die Oberfläche bekommt Live-Werte nur,
// solange sie sichtbar ist, und holt die Aufzeichnung am Ende ab.
@objc(HeartRatePlugin)
public class HeartRatePlugin: CAPPlugin, CAPBridgedPlugin, CBCentralManagerDelegate, CBPeripheralDelegate {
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

    private static let hrService = CBUUID(string: "180D")
    private static let hrMeasurement = CBUUID(string: "2A37")
    private static let saveEvery = 30

    private let queue = DispatchQueue(label: "at.schuetters.trainingslog.hr")
    private var central: CBCentralManager?
    private var peripheral: CBPeripheral?
    private var wantedId: UUID?
    private var lookingFor: DispatchWorkItem?
    private var onPoweredOn: [() -> Void] = []
    private var pendingScan: CAPPluginCall?
    private var found: [UUID: String] = [:]
    private var state = "disconnected"
    private var recording = false
    private var times: [Int] = []
    private var bpms: [Int] = []
    private var unsaved = 0
    private var appActive = true

    private lazy var fileURL: URL = {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("hr-recording.json")
    }()

    override public func load() {
        queue.async { self.restore() }
        let nc = NotificationCenter.default
        nc.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: nil) { [weak self] _ in
            self?.queue.async { self?.appActive = true }
        }
        nc.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: nil) { [weak self] _ in
            self?.queue.async {
                self?.appActive = false
                self?.save()
            }
        }
    }

    // MARK: Aufrufe aus der App

    @objc func scan(_ call: CAPPluginCall) {
        let seconds = min(max(call.getDouble("seconds") ?? 8, 2), 20)
        queue.async {
            self.pendingScan?.reject("Neue Suche gestartet")
            self.pendingScan = call
            self.found = [:]
            self.withCentral { central in
                for p in central.retrieveConnectedPeripherals(withServices: [Self.hrService]) {
                    self.found[p.identifier] = p.name ?? "Pulsgurt"
                }
                central.scanForPeripherals(withServices: [Self.hrService], options: nil)
                self.queue.asyncAfter(deadline: .now() + seconds) { self.finishScan() }
            }
        }
    }

    @objc func connect(_ call: CAPPluginCall) {
        guard let raw = call.getString("id"), let id = UUID(uuidString: raw) else {
            call.reject("Geräte-ID fehlt")
            return
        }
        queue.async {
            self.wantedId = id
            self.withCentral { _ in self.connectWanted() }
            call.resolve()
        }
    }

    @objc func disconnect(_ call: CAPPluginCall) {
        queue.async {
            self.wantedId = nil
            self.lookingFor?.cancel()
            if let p = self.peripheral { self.central?.cancelPeripheralConnection(p) }
            self.peripheral = nil
            self.setState("disconnected")
            call.resolve()
        }
    }

    @objc func startRecording(_ call: CAPPluginCall) {
        let resume = call.getBool("resume") ?? false
        queue.async {
            if !(resume && self.recording) {
                self.times = []
                self.bpms = []
            }
            self.recording = true
            self.save()
            call.resolve(["count": self.times.count])
        }
    }

    @objc func stopRecording(_ call: CAPPluginCall) {
        queue.async {
            let result: [String: Any] = ["t": NSArray(array: self.times), "bpm": NSArray(array: self.bpms)]
            self.recording = false
            self.times = []
            self.bpms = []
            try? FileManager.default.removeItem(at: self.fileURL)
            call.resolve(result)
        }
    }

    @objc func getSamples(_ call: CAPPluginCall) {
        let since = max(call.getInt("since") ?? 0, 0)
        queue.async {
            let from = min(since, self.times.count)
            call.resolve([
                "t": NSArray(array: Array(self.times[from...])),
                "bpm": NSArray(array: Array(self.bpms[from...])),
                "count": self.times.count
            ])
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        queue.async {
            call.resolve(["state": self.state, "recording": self.recording, "count": self.times.count])
        }
    }

    // MARK: Verbindung

    private func withCentral(_ run: @escaping (CBCentralManager) -> Void) {
        if central == nil {
            central = CBCentralManager(delegate: self, queue: queue, options: [CBCentralManagerOptionShowPowerAlertKey: true])
        }
        if let c = central, c.state == .poweredOn { run(c) } else { onPoweredOn.append { [weak self] in if let c = self?.central { run(c) } } }
    }

    private func connectWanted() {
        guard let id = wantedId, let central = central else { return }
        if let p = peripheral, p.identifier == id, p.state == .connected || p.state == .connecting { return }
        let known = central.retrievePeripherals(withIdentifiers: [id]).first
            ?? central.retrieveConnectedPeripherals(withServices: [Self.hrService]).first(where: { $0.identifier == id })
        if let p = known {
            attach(p)
            return
        }
        // Gerät dem System noch unbekannt: kurz gezielt suchen, nicht dauerhaft.
        setState("searching")
        central.scanForPeripherals(withServices: [Self.hrService], options: nil)
        let stop = DispatchWorkItem { [weak self] in
            guard let self = self, self.peripheral == nil else { return }
            if self.pendingScan == nil { self.central?.stopScan() }
            self.setState("notFound")
        }
        lookingFor = stop
        queue.asyncAfter(deadline: .now() + 30, execute: stop)
    }

    private func attach(_ p: CBPeripheral) {
        peripheral = p
        p.delegate = self
        setState("connecting")
        central?.connect(p, options: nil)
    }

    private func finishScan() {
        guard let call = pendingScan else { return }
        pendingScan = nil
        if peripheral != nil || wantedId == nil { central?.stopScan() }
        let devices = found.map { ["id": $0.key.uuidString, "name": $0.value] }
        call.resolve(["devices": NSArray(array: devices)])
    }

    private func setState(_ s: String) {
        state = s
        let name = peripheral?.name ?? ""
        DispatchQueue.main.async { self.notifyListeners("status", data: ["state": s, "name": name]) }
    }

    public func centralManagerDidUpdateState(_ central: CBCentralManager) {
        switch central.state {
        case .poweredOn:
            let run = onPoweredOn
            onPoweredOn = []
            run.forEach { $0() }
        case .unauthorized:
            pendingScan?.reject("Bluetooth-Zugriff nicht erlaubt")
            pendingScan = nil
            setState("unauthorized")
        case .poweredOff:
            pendingScan?.reject("Bluetooth ist aus")
            pendingScan = nil
            setState("off")
        case .unsupported:
            pendingScan?.reject("Kein Bluetooth")
            pendingScan = nil
            setState("unsupported")
        default:
            break
        }
    }

    public func centralManager(_ central: CBCentralManager, didDiscover p: CBPeripheral, advertisementData: [String: Any], rssi RSSI: NSNumber) {
        found[p.identifier] = p.name ?? (advertisementData[CBAdvertisementDataLocalNameKey] as? String) ?? "Pulsgurt"
        if let id = wantedId, p.identifier == id, peripheral == nil {
            lookingFor?.cancel()
            if pendingScan == nil { central.stopScan() }
            attach(p)
        }
    }

    public func centralManager(_ central: CBCentralManager, didConnect p: CBPeripheral) {
        setState("connected")
        p.discoverServices([Self.hrService])
    }

    public func centralManager(_ central: CBCentralManager, didFailToConnect p: CBPeripheral, error: Error?) {
        reconnect(p)
    }

    public func centralManager(_ central: CBCentralManager, didDisconnectPeripheral p: CBPeripheral, error: Error?) {
        reconnect(p)
    }

    // Ein ausstehender connect() hat kein Zeitlimit und kostet kaum Strom: iOS verbindet, sobald der Gurt wieder da ist.
    private func reconnect(_ p: CBPeripheral) {
        guard let id = wantedId, p.identifier == id else {
            setState("disconnected")
            return
        }
        setState("connecting")
        central?.connect(p, options: nil)
    }

    public func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
        guard let service = p.services?.first(where: { $0.uuid == Self.hrService }) else { return }
        p.discoverCharacteristics([Self.hrMeasurement], for: service)
    }

    public func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard let c = service.characteristics?.first(where: { $0.uuid == Self.hrMeasurement }) else { return }
        p.setNotifyValue(true, for: c)
    }

    public func peripheral(_ p: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
        guard c.uuid == Self.hrMeasurement, let data = c.value, let bpm = Self.parse(data) else { return }
        let t = Int(Date().timeIntervalSince1970 * 1000)
        if recording {
            times.append(t)
            bpms.append(bpm)
            unsaved += 1
            if unsaved >= Self.saveEvery { save() }
        }
        if appActive {
            DispatchQueue.main.async { self.notifyListeners("hr", data: ["bpm": bpm, "t": t]) }
        }
    }

    /// Heart Rate Measurement: Bit 0 = 16-Bit-Wert, Bit 2 = Hautkontakt unterstützt, Bit 1 = Kontakt erkannt.
    static func parse(_ data: Data) -> Int? {
        let b = [UInt8](data)
        guard b.count >= 2 else { return nil }
        let flags = b[0]
        let bpm: Int
        if flags & 0x01 != 0 {
            guard b.count >= 3 else { return nil }
            bpm = Int(b[1]) | (Int(b[2]) << 8)
        } else {
            bpm = Int(b[1])
        }
        let contactSupported = flags & 0x04 != 0
        let contact = flags & 0x02 != 0
        if contactSupported && !contact { return nil }
        return (25...240).contains(bpm) ? bpm : nil
    }

    // MARK: Sicherung, falls iOS die App beendet

    private func save() {
        unsaved = 0
        guard recording else { return }
        let obj: [String: Any] = ["recording": true, "t": times, "bpm": bpms]
        if let data = try? JSONSerialization.data(withJSONObject: obj) {
            try? data.write(to: fileURL, options: .atomic)
        }
    }

    private func restore() {
        guard let data = try? Data(contentsOf: fileURL),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              obj["recording"] as? Bool == true,
              let t = obj["t"] as? [Int], let bpm = obj["bpm"] as? [Int], t.count == bpm.count else { return }
        recording = true
        times = t
        bpms = bpm
    }
}
