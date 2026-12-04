import Foundation

// Reine Logik des Pulsgurts ohne UIKit, CoreBluetooth und Capacitor: wird zusätzlich vom
// Prüfprogramm web/ios/checks/main.swift (swiftc im macOS-Runner) übersetzt und geprüft.
enum HeartRateParse {
    /// Plausible Werte; alles außerhalb gilt als Messfehler.
    static let range = 25...240

    /// Heart Rate Measurement (0x2A37): Bit 0 = 16-Bit-Wert, Bit 2 = Hautkontakt unterstützt,
    /// Bit 1 = Kontakt erkannt. Ohne Hautkontakt oder außerhalb von `range` kein Wert.
    static func bpm(_ bytes: [UInt8]) -> Int? {
        guard bytes.count >= 2 else { return nil }
        let flags = bytes[0]
        let value: Int
        if flags & 0x01 != 0 {
            guard bytes.count >= 3 else { return nil }
            value = Int(bytes[1]) | (Int(bytes[2]) << 8)
        } else {
            value = Int(bytes[1])
        }
        let contactSupported = flags & 0x04 != 0
        let contact = flags & 0x02 != 0
        if contactSupported && !contact { return nil }
        return range.contains(value) ? value : nil
    }

    static func bpm(data: Data) -> Int? { bpm([UInt8](data)) }
}

// Wiederholen beim Einrichten der Messwerte (Dienst, Merkmal, Benachrichtigungen).
enum HeartRateSetup {
    /// Höchstens so viele Versuche je Verbindung; danach bleibt der Status `noData` stehen. (G)
    static let maxAttempts = 3
    /// Wartezeit vor dem nächsten Versuch in Sekunden (wie nach einem fehlgeschlagenen Verbinden).
    static let retryDelay = 3.0
    /// Ohne gültigen Wert so lange verbunden → `noData` („Verbunden, aber keine Werte“). (G)
    static let silentAfter = 15.0

    /// Nach `failures` fehlgeschlagenen Versuchen: noch einmal versuchen?
    static func shouldRetry(failures: Int) -> Bool { failures < maxAttempts }
}
