import Foundation
import UIKit
import CoreBluetooth

// Pulsgurt (Bluetooth Heart Rate Service 0x180D, Messwert 0x2A37) direkt über CoreBluetooth.
// Ein Recorder für die ganze App (Singleton): Er lebt unabhängig von der WebView, damit iOS ihn nach
// einem Beenden im Hintergrund wiederherstellen kann (Restore-ID) und spätere native Teile den Puls
// ohne JS bekommen. Das Plugin `HeartRatePlugin` ist nur die Brücke zur Oberfläche.
// Akku: Benachrichtigungen statt Abfragen, Suche nur auf Wunsch und befristet, Wiederverbinden über
// die gemerkte Geräte-ID (ohne Suche). Aufgezeichnet wird nativ, auch bei gesperrtem Bildschirm
// (UIBackgroundModes bluetooth-central); Live-Werte gehen nur an die Oberfläche, solange sie sichtbar ist.
final class HeartRateRecorder: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    static let shared = HeartRateRecorder()

    static let restoreId = "at.schuetters.trainingslog.hr"
    private static let hrService = CBUUID(string: "180D")
    private static let hrMeasurement = CBUUID(string: "2A37")
    private static let saveEvery = 30
    private static let searchSeconds = 30.0

    /// Statuswechsel (state, Gerätename) und Live-Werte (bpm, t in ms); beides auf dem Main-Thread.
    var onStatus: ((String, String) -> Void)?
    var onHeartRate: ((Int, Int) -> Void)?
    /// Für die Live-Aktivität: jeder gültige Wert, auch wenn die App im Hintergrund ist (auf dem Hauptthread gesetzt und gerufen).
    var onLiveHeartRate: ((Int) -> Void)?

    let queue = DispatchQueue(label: "at.schuetters.trainingslog.hr")
    private var central: CBCentralManager?
    private var peripheral: CBPeripheral?
    private var wantedId: UUID?
    private var lookingFor: DispatchWorkItem?
    private var lookingForId: UUID?
    private var onPoweredOn: [() -> Void] = []
    private var pendingScan: ((Result<[[String: String]], ScanError>) -> Void)?
    private var scanToken = 0
    private var found: [UUID: String] = [:]
    private(set) var state = "disconnected"
    private(set) var recording = false
    private var times: [Int] = []
    private var bpms: [Int] = []
    private var unsaved = 0
    private var appActive = true
    // Einrichten der Messwerte: Fehlversuche, Wiederholen nach Trennen, Wächter für „keine Werte“.
    private var setupFailures = 0
    private var retryAfterDisconnect = false
    private var notifying = false
    private var lastValueAt = Date.distantPast
    private var watchToken = 0

    struct ScanError: Error {
        let message: String
        let code: String
    }

    private static let fileURL: URL = {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("hr-recording.json")
    }()

    /// Beim App-Start (AppDelegate): Läuft laut Sicherung eine Aufzeichnung, entsteht der Recorder samt
    /// Bluetooth-Manager sofort – auch wenn iOS die App nur dafür im Hintergrund gestartet hat
    /// (launchOptions fehlen in Scene-Apps teils, deshalb zählt allein die Datei).
    /// Synchron: Apple verlangt den Manager mit Restore-ID, bevor didFinishLaunching zurückkehrt. Die
    /// Delegate-Aufrufe (auch willRestoreState) laufen weiter auf `queue`, also erst nach diesem Block.
    static func startIfRecording() {
        guard readSaved()?.recording == true else { return }
        let r = shared
        r.queue.sync { r.withCentral { _ in } }
    }

    private override init() {
        super.init()
        if Thread.isMainThread { appActive = UIApplication.shared.applicationState != .background }
        if let saved = Self.readSaved(), saved.recording {
            recording = true
            times = saved.t
            bpms = saved.bpm
            wantedId = saved.device
        }
        let nc = NotificationCenter.default
        nc.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: nil) { [weak self] _ in
            self?.queue.async { self?.becameActive() }
        }
        nc.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: nil) { [weak self] _ in
            self?.queue.async {
                self?.appActive = false
                self?.save()
            }
        }
        // Mit laufender Aufzeichnung den Manager gleich anlegen: Nur so übergibt iOS den wiederhergestellten Zustand.
        // (Beim App-Start wartet startIfRecording() darauf; hier asynchron, weil init auf jedem Thread laufen kann.)
        if recording { queue.async { self.withCentral { _ in } } }
    }

    // MARK: Aufrufe der Brücke (beliebiger Thread)

    func scan(seconds: Double, completion: @escaping (Result<[[String: String]], ScanError>) -> Void) {
        queue.async {
            self.pendingScan?(.failure(ScanError(message: "Neue Suche gestartet", code: "replaced")))
            self.pendingScan = nil
            self.scanToken += 1
            let token = self.scanToken
            // Bluetooth schon bekannt aus: sofort antworten, es kommt kein Statuswechsel mehr.
            if let c = self.central, let problem = Self.problem(c.state) {
                completion(.failure(ScanError(message: problem.message, code: problem.state)))
                return
            }
            self.pendingScan = completion
            self.found = [:]
            self.withCentral { central in
                // Eine inzwischen ersetzte oder abgelehnte Suche nicht nachträglich starten.
                guard self.scanToken == token, self.pendingScan != nil else { return }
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

    /// Mit dem Gurt verbinden. Ein ausdrücklicher Aufruf („Erneut suchen“, „Neu verbinden“) startet auch nach
    /// `notFound`, nach erschöpften Einrichtungs-Versuchen und bei einem stillen Gurt (`noData`) noch einmal.
    func connect(id: UUID, done: @escaping () -> Void) {
        queue.async {
            if self.wantedId != id { self.peripheralChanged() }
            self.wantedId = id
            self.setupFailures = 0
            self.save()
            self.withCentral { _ in self.connectWanted(retry: true) }
            done()
        }
    }

    func disconnect(done: @escaping () -> Void) {
        queue.async {
            self.wantedId = nil
            self.cancelSearch()
            if self.pendingScan == nil { self.stopScan() }
            if let p = self.peripheral { self.central?.cancelPeripheralConnection(p) }
            self.peripheral = nil
            self.peripheralChanged()
            self.save()
            self.setState("disconnected")
            done()
        }
    }

    func startRecording(resume: Bool, done: @escaping (Int) -> Void) {
        queue.async {
            if !(resume && self.recording) {
                self.times = []
                self.bpms = []
            }
            self.recording = true
            self.save()
            done(self.times.count)
        }
    }

    func stopRecording(done: @escaping ([Int], [Int]) -> Void) {
        queue.async {
            let t = self.times, bpm = self.bpms
            self.recording = false
            self.times = []
            self.bpms = []
            try? FileManager.default.removeItem(at: Self.fileURL)
            done(t, bpm)
        }
    }

    func samples(since: Int, done: @escaping ([Int], [Int], Int) -> Void) {
        queue.async {
            let from = min(max(since, 0), self.times.count)
            done(Array(self.times[from...]), Array(self.bpms[from...]), self.times.count)
        }
    }

    func status(done: @escaping (String, Bool, Int) -> Void) {
        queue.async { done(self.state, self.recording, self.times.count) }
    }

    // MARK: Verbindung (nur auf `queue`)

    private func withCentral(_ run: @escaping (CBCentralManager) -> Void) {
        if central == nil {
            central = CBCentralManager(delegate: self, queue: queue, options: [
                CBCentralManagerOptionShowPowerAlertKey: true,
                CBCentralManagerOptionRestoreIdentifierKey: Self.restoreId
            ])
        }
        if let c = central, c.state == .poweredOn { run(c) } else { onPoweredOn.append { [weak self] in if let c = self?.central { run(c) } } }
    }

    private func connectWanted(retry: Bool = false) {
        guard let id = wantedId, let central = central else { return }
        if let p = peripheral, p.identifier == id {
            if p.state == .connecting { return }
            if p.state == .connected {
                guard retry else { return }
                if !notifying {
                    // Verbunden, aber (noch) keine Messwerte eingerichtet: neu einrichten.
                    setState("connecting")
                    p.discoverServices([Self.hrService])
                } else if state == "noData" {
                    // Verbunden, aber still („Neu verbinden“): Verbindung neu aufbauen, damit der Knopf sichtbar
                    // etwas tut und ein hängendes Einrichten sich löst; ohne Hautkontakt folgt nach 15 s wieder „noData“.
                    notifying = false
                    watchToken += 1
                    retryAfterDisconnect = true
                    setState("connecting")
                    central.cancelPeripheralConnection(p)
                }
                return
            }
        }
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
        queue.asyncAfter(deadline: .now() + Self.searchSeconds, execute: stop)
    }

    private func attach(_ p: CBPeripheral) {
        if let old = peripheral, old !== p { central?.cancelPeripheralConnection(old) }
        if peripheral !== p { peripheralChanged() }
        peripheral = p
        p.delegate = self
        setState("connecting")
        central?.connect(p, options: nil)
    }

    /// Anderes oder kein Gerät: Zustand des Einrichtens zurücksetzen.
    private func peripheralChanged() {
        setupFailures = 0
        retryAfterDisconnect = false
        notifying = false
        watchToken += 1
    }

    // Zurück im Vordergrund mit laufender Aufzeichnung und nicht gefundenem Gurt: einmal erneut suchen (G).
    private func becameActive() {
        appActive = true
        if recording && state == "notFound" && wantedId != nil, let c = central, c.state == .poweredOn {
            connectWanted()
        }
    }

    private func finishScan() {
        guard let done = pendingScan else { return }
        pendingScan = nil
        if lookingFor == nil { stopScan() } // eine gezielte Suche beendet ihr eigener 30-s-Stopp
        done(.success(found.map { ["id": $0.key.uuidString, "name": $0.value] }))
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
        DispatchQueue.main.async { self.onStatus?(s, name) }
    }

    // MARK: CBCentralManagerDelegate

    // iOS hat die App für eine laufende Verbindung neu gestartet: Gerät übernehmen. Weitere Aufrufe an
    // Manager und Gerät erst nach .poweredOn (centralManagerDidUpdateState).
    func centralManager(_ central: CBCentralManager, willRestoreState dict: [String: Any]) {
        let restored = dict[CBCentralManagerRestoredStatePeripheralsKey] as? [CBPeripheral] ?? []
        guard let p = restored.first(where: { wantedId == nil || $0.identifier == wantedId }) else { return }
        if wantedId == nil { wantedId = p.identifier }
        peripheral = p
        p.delegate = self
        notifying = Self.measurement(of: p)?.isNotifying == true
        state = p.state == .connected && notifying ? "connected" : "connecting"
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        if central.state == .poweredOn {
            let run = onPoweredOn
            onPoweredOn = []
            run.forEach { $0() }
            // Bluetooth war aus, hat sich zurückgesetzt oder iOS hat die App wiederhergestellt: den gemerkten Gurt verbinden.
            if wantedId != nil { connectWanted(retry: true) }
            if notifying { watch() }
            return
        }
        if central.state == .resetting {
            // Bluetooth startet neu: iOS hat Verbindung und Suche verworfen; nach .poweredOn verbindet der Recorder von selbst.
            peripheral = nil
            peripheralChanged()
            cancelSearch()
            pendingScan?(.failure(ScanError(message: "Bluetooth startet neu – bitte noch einmal suchen", code: "resetting")))
            pendingScan = nil
            setState(wantedId != nil ? "connecting" : "disconnected")
            return
        }
        guard let problem = Self.problem(central.state) else { return }
        // iOS hat Verbindung, Suche und ausstehendes connect() verworfen, ohne didDisconnect zu melden.
        // Die Warteliste verfällt: Nach dem Einschalten verbindet connectWanted() den gemerkten Gurt,
        // eine wartende Suche ist abgelehnt.
        onPoweredOn = []
        peripheral = nil
        peripheralChanged()
        cancelSearch()
        pendingScan?(.failure(ScanError(message: problem.message, code: problem.state)))
        pendingScan = nil
        setState(problem.state)
    }

    func centralManager(_ central: CBCentralManager, didDiscover p: CBPeripheral, advertisementData: [String: Any], rssi RSSI: NSNumber) {
        found[p.identifier] = p.name ?? (advertisementData[CBAdvertisementDataLocalNameKey] as? String) ?? "Pulsgurt"
        if let id = wantedId, p.identifier == id, peripheral?.identifier != id {
            cancelSearch()
            if pendingScan == nil { central.stopScan() }
            attach(p)
        }
    }

    // Verbunden heißt hier erst: Messwerte eingeschaltet (didUpdateNotificationStateFor). Bis dahin „connecting“.
    func centralManager(_ central: CBCentralManager, didConnect p: CBPeripheral) {
        guard p === peripheral else { return }
        notifying = false
        setState("connecting")
        p.discoverServices([Self.hrService])
    }

    // Fehlschläge kommen oft sofort wieder (z. B. Kopplungsfehler): nicht im Kreis, sondern nach 3 s erneut.
    func centralManager(_ central: CBCentralManager, didFailToConnect p: CBPeripheral, error: Error?) {
        guard p === peripheral, let id = wantedId, p.identifier == id else { return }
        setState("connecting")
        connectLater(p)
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral p: CBPeripheral, error: Error?) {
        guard p === peripheral else { return } // ein ersetzter Gurt ändert den Status nicht mehr
        notifying = false
        watchToken += 1
        if retryAfterDisconnect {
            retryAfterDisconnect = false
            connectLater(p) // Status bleibt („noData“ bzw. „connecting“), bis der neue Versuch die Messwerte einschaltet
            return
        }
        reconnect(p)
    }

    private func connectLater(_ p: CBPeripheral) {
        queue.asyncAfter(deadline: .now() + HeartRateSetup.retryDelay) { [weak self] in
            guard let self = self, self.wantedId == p.identifier, self.peripheral === p, p.state == .disconnected else { return }
            self.central?.connect(p, options: nil)
        }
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

    // MARK: CBPeripheralDelegate

    func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
        guard p === peripheral else { return }
        guard error == nil, let service = p.services?.first(where: { $0.uuid == Self.hrService }) else {
            setupFailed(p)
            return
        }
        p.discoverCharacteristics([Self.hrMeasurement], for: service)
    }

    func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard p === peripheral else { return }
        guard error == nil, let c = service.characteristics?.first(where: { $0.uuid == Self.hrMeasurement }) else {
            setupFailed(p)
            return
        }
        p.setNotifyValue(true, for: c)
    }

    func peripheral(_ p: CBPeripheral, didUpdateNotificationStateFor c: CBCharacteristic, error: Error?) {
        guard p === peripheral, c.uuid == Self.hrMeasurement else { return }
        guard error == nil, c.isNotifying else {
            setupFailed(p)
            return
        }
        notifying = true
        setupFailures = 0
        lastValueAt = Date()
        setState("connected")
        watch()
    }

    /// Dienst, Merkmal oder Benachrichtigungen nicht eingerichtet: „Verbunden, aber keine Werte“, nach 3 s
    /// neu verbinden, höchstens drei Versuche; danach bleibt „noData“ bis „Neu verbinden“.
    private func setupFailed(_ p: CBPeripheral) {
        guard let id = wantedId, p.identifier == id else { return }
        notifying = false
        setupFailures += 1
        setState("noData")
        guard HeartRateSetup.shouldRetry(failures: setupFailures) else { return }
        retryAfterDisconnect = true
        central?.cancelPeripheralConnection(p)
    }

    func peripheral(_ p: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
        guard p === peripheral, c.uuid == Self.hrMeasurement, let data = c.value, let bpm = HeartRateParse.bpm(data: data) else { return }
        lastValueAt = Date()
        if state == "noData" && notifying { setState("connected") }
        let t = Int(Date().timeIntervalSince1970 * 1000)
        if recording {
            times.append(t)
            bpms.append(bpm)
            unsaved += 1
            if unsaved >= Self.saveEvery { save() }
        }
        if appActive {
            DispatchQueue.main.async { self.onHeartRate?(bpm, t) }
        }
        DispatchQueue.main.async { self.onLiveHeartRate?(bpm) }
    }

    // Verbunden, aber ohne gültigen Wert (z. B. kein Hautkontakt): nach `silentAfter` Sekunden „noData“,
    // mit dem nächsten Wert wieder „connected“. Ein Zeitgeber je Intervall, nur solange Werte eingeschaltet sind.
    private func watch() {
        watchToken += 1
        let token = watchToken
        queue.asyncAfter(deadline: .now() + HeartRateSetup.silentAfter) { [weak self] in
            guard let self = self, self.watchToken == token, self.notifying else { return }
            if self.state == "connected" && Date().timeIntervalSince(self.lastValueAt) >= HeartRateSetup.silentAfter {
                self.setState("noData")
            }
            self.watch()
        }
    }

    private static func measurement(of p: CBPeripheral) -> CBCharacteristic? {
        p.services?.first(where: { $0.uuid == hrService })?.characteristics?.first(where: { $0.uuid == hrMeasurement })
    }

    // MARK: Sicherung, falls iOS die App beendet

    // Format bleibt `{ recording, t, bpm }` (ältere App-Stände lesen nur diese Felder); `device` ist neu und
    // optional: die Geräte-ID, damit eine Wiederherstellung ohne Oberfläche weiß, welcher Gurt gemeint ist.
    private func save() {
        unsaved = 0
        guard recording else { return }
        var obj: [String: Any] = ["recording": true, "t": times, "bpm": bpms]
        if let id = wantedId { obj["device"] = id.uuidString }
        if let data = try? JSONSerialization.data(withJSONObject: obj) {
            try? data.write(to: Self.fileURL, options: .atomic)
            // Pulswerte nicht ins iCloud- oder Geräte-Backup (SW-20); nach jedem Schreiben, `.atomic` legt die Datei neu an
            var url = Self.fileURL
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try? url.setResourceValues(values)
        }
    }

    private static func readSaved() -> (recording: Bool, t: [Int], bpm: [Int], device: UUID?)? {
        guard let data = try? Data(contentsOf: fileURL),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              obj["recording"] as? Bool == true,
              let t = obj["t"] as? [Int], let bpm = obj["bpm"] as? [Int], t.count == bpm.count else { return nil }
        let device = (obj["device"] as? String).flatMap { UUID(uuidString: $0) }
        return (true, t, bpm, device)
    }
}
