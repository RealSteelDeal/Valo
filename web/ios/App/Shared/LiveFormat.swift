import Foundation

// Reine Helfer der Live-Aktivität (nur Foundation; geprüft in ios/checks/main.swift): Pulszone, Drossel der
// Puls-Aktualisierung und Akzentfarbe.
enum LiveFormat {
    static let minGap: TimeInterval = 10
    static let maxGap: TimeInterval = 60
    static let minChange = 3
    static let pulseTimeout: TimeInterval = 30

    /// Schlüssel der Zone (`below`, `z2`, `above`) wie ZONE_TEXT in liveActivity.js; ohne Grenzen keine Zone.
    static func zoneKey(bpm: Int, low: Int, high: Int) -> String? {
        guard low > 0, high >= low else { return nil }
        if bpm < low { return "below" }
        if bpm > high { return "above" }
        return "z2"
    }

    /// Puls sparsam melden (G): frühestens nach 10 s und nur bei mindestens 3 Schlägen Unterschied oder neuer Zone,
    /// spätestens nach 60 s. Der erste Wert geht sofort.
    static func shouldSend(bpm: Int, zone: String?, lastBpm: Int?, lastZone: String?, since: TimeInterval) -> Bool {
        guard let lastBpm else { return true }
        if since >= maxGap { return true }
        if since < minGap { return false }
        return abs(bpm - lastBpm) >= minChange || zone != lastZone
    }

    /// „#rrggbb“ → Anteile 0…1.
    static func rgb(_ hex: String) -> (r: Double, g: Double, b: Double)? {
        var s = hex.trimmingCharacters(in: .whitespaces)
        guard s.hasPrefix("#") else { return nil }
        s.removeFirst()
        guard s.count == 6, let v = UInt32(s, radix: 16) else { return nil }
        return (Double((v >> 16) & 0xFF) / 255, Double((v >> 8) & 0xFF) / 255, Double(v & 0xFF) / 255)
    }

    /// Relative Helligkeit nach WCAG.
    static func luminance(_ c: (r: Double, g: Double, b: Double)) -> Double {
        func lin(_ v: Double) -> Double { v <= 0.03928 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
        return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b)
    }

    /// Akzent auf dem dunklen Grund der Live-Aktivität: die Farbe des Themes, bei weniger als 3 : 1 Kontrast Weiß.
    static func accent(_ hex: String) -> (r: Double, g: Double, b: Double) {
        guard let c = rgb(hex) else { return (1, 1, 1) }
        let contrast = (luminance(c) + 0.05) / 0.05
        return contrast >= 3 ? c : (1, 1, 1)
    }

    /// Feste Dauer „12:34“ bzw. „1:02:03“ für die stehende Uhr.
    static func clock(_ seconds: Int) -> String {
        let s = Swift.max(0, seconds)
        let h = s / 3600, m = (s % 3600) / 60, r = s % 60
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, r) : String(format: "%d:%02d", m, r)
    }
}
