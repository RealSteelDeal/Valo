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
    private var lookingForId: UUID?
    private var onPoweredOn: [() -> Void] = []
    private var pendingScan: CAPPluginCall?
    private var scanToken = 0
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
        queue.async {
            self.pendingScan?.reject("Neue Suche gestartet")
            self.scanToken += 1
            let token = self.scanToken
            // Bluetooth schon bekannt aus: sofort antworten, es kommt kein Statuswechsel mehr.
            if let c = self.central, let problem = Self.problem(c.state) {
                self.pendingScan = nil
                call.reject(problem.message)
                return
            }
            self.pendingScan = call
            self.found = [:]
            self.withCentral { central in
                // Eine inzwischen ersetzte oder abgelehnte Suche nicht nachträglich starten.
                guard self.scanToken == token, self.pendingScan === call else { return }
                for p in central.retrieveConnectedPeripherals(withServices: [Self.hrService]) {
                    self.found[p.identifier] = p.name ?? "Pulsgurt"
                }
                central.scanForPeripherals(withServices: [Self.hrService], options: nil)
                self.queue.asyncAfter(deadline: .now() + seconds) {
                    if self.scanToken == token { self.finishScan() }
                }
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
            self.cancelSearch()
            if self.pendingScan == nil { self.stopScan() }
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
        if lookingFor != nil {
            if lookingForId == id { return } // Suche nach genau diesem Gurt läuft schon
            cancelSearch()
            if pendingScan == nil { stopScan() } // startet unten neu, falls der neue Gurt gesucht werden muss
        }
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
            guard let self = self else { return }
            self.lookingFor = nil
            self.lookingForId = nil
            if self.pendingScan == nil { self.stopScan() }
            if self.peripheral?.identifier != id { self.setState("notFound") }
        }
        lookingFor = stop
        lookingForId = id
        queue.asyncAfter(deadline: .now() + 30, execute: stop)
    }

    private func attach(_ p: CBPeripheral) {
        if let old = peripheral, old !== p { central?.cancelPeripheralConnection(old) }
        peripheral = p
        p.delegate = self
        setState("connecting")
        central?.connect(p, options: nil)
    }

    private func finishScan() {
        guard let call = pendingScan else { return }
        pendingScan = nil
        if lookingFor == nil { stopScan() } // eine gezielte Suche beendet ihr eigener 30-s-Stopp
        let devices = found.map { ["id": $0.key.uuidString, "name": $0.value] }
        call.resolve(["devices": NSArray(array: devices)])
    }

    private func cancelSearch() {
        lookingFor?.cancel()
        lookingFor = nil
        lookingForId = nil
    }

    // stopScan() außerhalb von .poweredOn ist ein API-Fehler (nur Warnung im Log), also vorher prüfen.
    private func stopScan() {
        if let c = central, c.state == .poweredOn { c.stopScan() }
    }

    private static func problem(_ s: CBManagerState) -> (state: String, message: String)? {
        switch s {
        case .unauthorized: return ("unauthorized", "Bluetooth-Zugriff nicht erlaubt")
        case .poweredOff: return ("off", "Bluetooth ist aus")
        case .unsupported: return ("unsupported", "Kein Bluetooth")
        default: return nil
        }
    }

    private func setState(_ s: String) {
        state = s
        let name = peripheral?.name ?? ""
        DispatchQueue.main.async { self.notifyListeners("status", data: ["state": s, "name": name]) }
    }

    public func centralManagerDidUpdateState(_ central: CBCentralManager) {
        if central.state == .poweredOn {
            let run = onPoweredOn
            onPoweredOn = []
            run.forEach { $0() }
            // Bluetooth war aus oder hat sich zurückgesetzt: den gemerkten Gurt wieder verbinden.
            if wantedId != nil { connectWanted() }
            return
        }
        guard central.state == .poweredOff || central.state == .resetting || Self.problem(central.state) != nil else { return }
        // iOS hat Verbindung, Suche und ausstehendes connect() verworfen, ohne didDisconnect zu melden.
        peripheral = nil
        cancelSearch()
        let problem = Self.problem(central.state) ?? (state: "off", message: "Bluetooth ist aus")
        pendingScan?.reject(problem.message)
        pendingScan = nil
        setState(problem.state)
    }

    public func centralManager(_ central: CBCentralManager, didDiscover p: CBPeripheral, advertisementData: [String: Any], rssi RSSI: NSNumber) {
        found[p.identifier] = p.name ?? (advertisementData[CBAdvertisementDataLocalNameKey] as? String) ?? "Pulsgurt"
        if let id = wantedId, p.identifier == id, peripheral?.identifier != id {
            cancelSearch()
            if pendingScan == nil { central.stopScan() }
            attach(p)
        }
    }

    public func centralManager(_ central: CBCentralManager, didConnect p: CBPeripheral) {
        setState("connected")
        p.discoverServices([Self.hrService])
    }

    // Fehlschläge kommen oft sofort wieder (z. B. Kopplungsfehler): nicht im Kreis, sondern nach 3 s erneut.
    public func centralManager(_ central: CBCentralManager, didFailToConnect p: CBPeripheral, error: Error?) {
        guard p === peripheral, let id = wantedId, p.identifier == id else { return }
        setState("connecting")
        queue.asyncAfter(deadline: .now() + 3) { [weak self] in
            guard let self = self, self.wantedId == p.identifier, self.peripheral === p, p.state == .disconnected else { return }
            self.central?.connect(p, options: nil)
        }
    }

    public func centralManager(_ central: CBCentralManager, didDisconnectPeripheral p: CBPeripheral, error: Error?) {
        reconnect(p)
    }

    // Ein ausstehender connect() hat kein Zeitlimit und kostet kaum Strom: iOS verbindet, sobald der Gurt wieder da ist.
    private func reconnect(_ p: CBPeripheral) {
        if let cur = peripheral, cur !== p { return } // ein ersetzter Gurt ändert den Status nicht mehr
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
        guard p === peripheral, c.uuid == Self.hrMeasurement, let data = c.value, let bpm = Self.parse(data) else { return }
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
