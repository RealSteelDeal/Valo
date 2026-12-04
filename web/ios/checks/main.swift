import Foundation

// Prüfprogramm für die reine Swift-Logik (ohne Xcode-Test-Target). Läuft in .github/workflows/ios.yml:
//   swiftc ios/App/App/HeartRateParse.swift ios/checks/main.swift -o "$RUNNER_TEMP/checks" && "$RUNNER_TEMP/checks"
// Jede verletzte Bedingung beendet das Programm mit Fehler und Zeilennummer.

var checks = 0
func check(_ condition: Bool, _ message: String, line: UInt = #line) {
    checks += 1
    precondition(condition, message, line: line)
}

// 8-Bit-Wert (Bit 0 = 0), ohne Hautkontakt-Unterstützung
check(HeartRateParse.bpm([0x00, 72]) == 72, "8-Bit-Wert")
// 16-Bit-Wert (Bit 0 = 1), little endian: 0x0078 = 120
check(HeartRateParse.bpm([0x01, 0x78, 0x00]) == 120, "16-Bit-Wert")
check(HeartRateParse.bpm([0x01, 0xC8, 0x00, 0x10, 0x03]) == 200, "16-Bit-Wert mit angehängten RR-Intervallen")
// Hautkontakt unterstützt (Bit 2) und erkannt (Bit 1)
check(HeartRateParse.bpm([0x06, 64]) == 64, "Hautkontakt erkannt")
// Hautkontakt unterstützt, aber nicht erkannt: kein Wert
check(HeartRateParse.bpm([0x04, 64]) == nil, "Hautkontakt nicht erkannt")
// Kontakt-Bit ohne Unterstützung zählt nicht
check(HeartRateParse.bpm([0x02, 64]) == 64, "Kontakt-Bit ohne Unterstützung")
// Grenzen 25–240
check(HeartRateParse.bpm([0x00, 24]) == nil, "24 verworfen")
check(HeartRateParse.bpm([0x00, 25]) == 25, "25 gültig")
check(HeartRateParse.bpm([0x00, 240]) == 240, "240 gültig")
check(HeartRateParse.bpm([0x00, 241]) == nil, "241 verworfen")
check(HeartRateParse.bpm([0x01, 0x2C, 0x01]) == nil, "16-Bit 300 verworfen")
check(HeartRateParse.bpm([0x00, 0]) == nil, "0 verworfen")
// zu kurze Daten
check(HeartRateParse.bpm([]) == nil, "leer")
check(HeartRateParse.bpm([0x00]) == nil, "nur Flags")
check(HeartRateParse.bpm([0x01, 0x78]) == nil, "16-Bit-Wert ohne zweites Byte")
// Data-Variante wie im Plugin
check(HeartRateParse.bpm(data: Data([0x06, 0x50])) == 80, "Data")

// Einrichten wiederholen: höchstens drei Versuche
check(HeartRateSetup.maxAttempts == 3, "drei Versuche")
check(HeartRateSetup.shouldRetry(failures: 1), "nach dem 1. Fehler erneut")
check(HeartRateSetup.shouldRetry(failures: 2), "nach dem 2. Fehler erneut")
check(!HeartRateSetup.shouldRetry(failures: 3), "nach dem 3. Fehler nicht mehr")
check(HeartRateSetup.retryDelay == 3, "3 s Pause wie nach fehlgeschlagenem Verbinden")
check(HeartRateSetup.silentAfter > 5, "Stille-Grenze länger als ein Messabstand")

print("Swift-Prüfungen: \(checks) bestanden")
