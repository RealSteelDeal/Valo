import Foundation

// Prüfprogramm für die reine Swift-Logik (ohne Xcode-Test-Target). Läuft in .github/workflows/ios.yml:
//   swiftc ios/App/App/HeartRateParse.swift ios/App/App/PasskeyFormat.swift ios/App/Shared/LiveFormat.swift
//     ios/App/Shared/WidgetPayload.swift ios/App/Shared/PushCrypto.swift ios/checks/main.swift -o "$RUNNER_TEMP/checks" && "$RUNNER_TEMP/checks"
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

// Passkeys: base64url wie im Browser
check(PasskeyFormat.encode(Data([251, 255, 0, 1, 2])) == "-_8AAQI", "base64url ohne Füllzeichen")
check(PasskeyFormat.decode("-_8AAQI") == Data([251, 255, 0, 1, 2]), "base64url zurück")
check(PasskeyFormat.decode("AQ") == Data([1]), "zwei Zeichen")
check(PasskeyFormat.decode("A") == nil, "ein Zeichen ist ungültig")
check(PasskeyFormat.decode("!!!!") == nil, "ungültige Zeichen")
let reg = PasskeyFormat.registration(id: Data([9]), clientData: Data([1]), attestation: Data([2]))
check(reg["id"] as? String == "CQ" && reg["rawId"] as? String == "CQ" && reg["type"] as? String == "public-key", "Kennung und Typ")
check((reg["response"] as? [String: Any])?["attestationObject"] as? String == "Ag", "Attestation")
let asr = PasskeyFormat.assertion(id: Data([9]), clientData: Data([1]), authenticatorData: Data([3]), signature: Data([4]), userHandle: Data())
check((asr["response"] as? [String: Any])?["signature"] as? String == "BA", "Signatur")
check((asr["response"] as? [String: Any])?["userHandle"] == nil, "leere Nutzerkennung fehlt")
check(PasskeyFormat.errorCode(code: 1001, message: "") == "cancelled", "abgebrochen")
check(PasskeyFormat.errorCode(code: 1006, message: "") == "exists", "Passkey gibt es schon")
check(PasskeyFormat.errorCode(code: 1004, message: "Application with identifier X is not associated with domain y") == "domain", "Domain nennt die App nicht")
check(PasskeyFormat.errorCode(code: 1004, message: "x") == "failed", "sonstiger Fehler")

// Live-Aktivität: Zone, Drossel, Akzent, Uhr
check(LiveFormat.zoneKey(bpm: 110, low: 120, high: 140) == "below", "unter der Zone")
check(LiveFormat.zoneKey(bpm: 120, low: 120, high: 140) == "z2", "untere Grenze zählt zur Zone")
check(LiveFormat.zoneKey(bpm: 140, low: 120, high: 140) == "z2", "obere Grenze zählt zur Zone")
check(LiveFormat.zoneKey(bpm: 141, low: 120, high: 140) == "above", "über der Zone")
check(LiveFormat.zoneKey(bpm: 130, low: 0, high: 0) == nil, "ohne Grenzen keine Zone")
check(LiveFormat.shouldSend(bpm: 120, zone: "z2", lastBpm: nil, lastZone: nil, since: 0), "erster Wert sofort")
check(!LiveFormat.shouldSend(bpm: 150, zone: "above", lastBpm: 120, lastZone: "z2", since: 9), "vor 10 s nie")
check(!LiveFormat.shouldSend(bpm: 122, zone: "z2", lastBpm: 120, lastZone: "z2", since: 30), "2 Schläge sind keine Änderung")
check(LiveFormat.shouldSend(bpm: 123, zone: "z2", lastBpm: 120, lastZone: "z2", since: 10), "3 Schläge nach 10 s")
check(LiveFormat.shouldSend(bpm: 121, zone: "above", lastBpm: 120, lastZone: "z2", since: 10), "neue Zone")
check(LiveFormat.shouldSend(bpm: 120, zone: "z2", lastBpm: 120, lastZone: "z2", since: 60), "spätestens nach 60 s")
check(LiveFormat.rgb("#ff0080").map { $0.r == 1 && $0.g == 0 && abs($0.b - 128.0 / 255) < 0.001 } == true, "Hex lesen")
check(LiveFormat.rgb("ff0080") == nil && LiveFormat.rgb("#ff00") == nil && LiveFormat.rgb("#gggggg") == nil, "ungültiges Hex")
check(LiveFormat.accent("#ff8c3c").r == 1 && LiveFormat.accent("#ff8c3c").g < 1, "helle Akzentfarbe bleibt")
for hex in ["#1a1a40", "#7b3fe4", "#000000", "#ff8c3c"] {
    check(LiveFormat.contrast(LiveFormat.accent(hex), LiveFormat.surface) >= 4.5, "Akzent \(hex) ist als Text lesbar")
}
check(LiveFormat.accent("#7b3fe4").b > LiveFormat.accent("#7b3fe4").g, "aufgehellter Akzent behält seinen Ton")
let ends = Date(timeIntervalSince1970: 1_800_000_000)
check(LiveFormat.staleDate(mode: "rest", endsAt: ends, now: ends.addingTimeInterval(-90)) == ends.addingTimeInterval(1), "Pause: überholt kurz nach dem Ende")
check(LiveFormat.staleDate(mode: "run", endsAt: nil, now: ends) == ends.addingTimeInterval(10_800), "Einheit: nach 3 h ohne Eingabe")
check(LiveFormat.staleDate(mode: "paused", endsAt: nil, now: ends) == nil, "angehaltene Uhr altert nicht")
check(!LiveFormat.isOver(mode: "rest", endsAt: ends, stale: false, now: ends.addingTimeInterval(-1)), "Pause läuft")
check(LiveFormat.isOver(mode: "rest", endsAt: ends, stale: false, now: ends), "Pause um, auch ohne Meldung von iOS")
check(LiveFormat.isOver(mode: "run", endsAt: nil, stale: true, now: ends) && !LiveFormat.isOver(mode: "run", endsAt: nil, stale: false, now: ends), "vergessene Einheit")
check(LiveFormat.accent("").b == 1, "ohne Farbe Weiß")
check(LiveFormat.clock(754) == "12:34" && LiveFormat.clock(3723) == "1:02:03" && LiveFormat.clock(-5) == "0:00", "feste Uhr")

// Widget „Valo heute“: Stand lesen und je Tag entscheiden
var utc = Calendar(identifier: .gregorian)
utc.timeZone = TimeZone(identifier: "UTC")!
let widgetJSON = """
{"v":1,"at":"2026-12-25T09:30:00.000Z","done":"","days":[
{"date":"2026-12-25","time":"16:00","title":"Ganzkörper · Kraft","kind":"kraft","bonus":false},
{"date":"2026-12-28","time":"07:30","title":"Ganzkörper · Kraft","kind":"kraft","bonus":false},
{"date":"2026-12-30","time":"18:00","title":"Mittwoch · Ausdauer","kind":"ausdauer","bonus":true}],
"week":{"start":"2026-12-21","end":"2026-12-27","kraft":1,"kraftSoll":2,"min":45,"minSoll":90}}
"""
let payload = WidgetPayload.decode(widgetJSON)
check(payload != nil && payload?.days.count == 3, "Stand lesbar")
check(WidgetPayload.decode(nil) == nil && WidgetPayload.decode("{}") == nil && WidgetPayload.decode("{\"v\":2,\"at\":\"\",\"days\":[],\"done\":\"\"}") == nil, "kein oder fremder Stand")
check(WidgetLogic.view(nil, today: "2026-12-25", calendar: utc) == .open, "ohne Stand: Valo öffnen")
if let payload {
    check(WidgetLogic.view(payload, today: "2026-12-25", calendar: utc) == .today(payload.days[0]), "heute geplant")
    var done = payload
    done.done = "2026-12-25"
    check(WidgetLogic.view(done, today: "2026-12-25", calendar: utc) == .done(payload.days[0], next: payload.days[1], when: "Mo 07:30"), "heute erledigt, dann der nächste Termin")
    check(WidgetLogic.view(done, today: "2026-12-28", calendar: utc) == .today(payload.days[1]), "erledigt gilt nur für seinen Tag")
    check(WidgetLogic.view(payload, today: "2026-12-26", calendar: utc) == .next(payload.days[1], when: "Mo 07:30"), "nächster Termin mit Wochentag")
    check(WidgetLogic.view(payload, today: "2026-12-27", calendar: utc) == .next(payload.days[1], when: "Morgen 07:30"), "morgen")
    check(WidgetLogic.view(payload, today: "2026-12-31", calendar: utc) == .free, "nichts mehr geplant")
    check(WidgetLogic.view(payload, today: "2027-01-01", calendar: utc) == .free, "achter Tag ist noch abgedeckt")
    check(WidgetLogic.view(payload, today: "2027-01-02", calendar: utc) == .open, "danach: Valo öffnen")
    check(WidgetLogic.week(payload, today: "2026-12-27")?.kraft == 1, "Stand in seiner Woche")
    check(payload.tint == nil, "Stand ohne Farben bleibt lesbar")
    check(payload.week.map(WidgetLogic.weekLine) == "Kraft 1/2 · 45/90 min", "Wochenzeile")
    let later = WidgetLogic.week(payload, today: "2026-12-28")
    check(later?.kraft == 0 && later?.min == 0 && later?.kraftSoll == 2, "neue Woche beginnt bei null")
}
check(WidgetLogic.weekLine(WidgetPayload.Week(start: "", end: "", kraft: 0, kraftSoll: 0, min: 5, minSoll: 90)) == "5/90 min", "Wochenzeile nur mit Soll")
check(WidgetLogic.join("Heute", "") == "Heute", "Termin ohne Uhrzeit")
check(WidgetLogic.shift("2026-12-31", by: 1, calendar: utc) == "2027-01-01", "Jahreswechsel")
check(WidgetLogic.part(1, of: 2) == 0.5 && WidgetLogic.part(5, of: 2) == 1 && WidgetLogic.part(1, of: 0) == 0, "Anteil am Soll")
check(WidgetLogic.refreshDates(from: Date(timeIntervalSince1970: 1_800_000_000), calendar: utc).count == 9, "jetzt und acht Mitternächte")

// Mitteilung des Servers entschlüsseln: derselbe Vektor wie TestAPNsVector in backend/push/apns_test.go
let pushKey = Data("0123456789abcdef0123456789abcdef".utf8)
let pushEnc = "8K/Dviupt9IyHoRex+NwXtWI0qmi0FfczKadED84+6IiWgzBMgZlkXJkxpQj/NwbTAOGf6pq57VulJmaypuPGpg5xlMv1OsfJpfnCclzvWPxfPhf/H1MgwAzt7UF9ecRTEly3uWq/ASDOTidGj+9P3j97N8COyXPynm0k7svu8s+Z9FbI/545EV2GdyJoHBW4JEIiA=="
let pushOpened = PushCrypto.open(pushEnc, key: pushKey)
check(pushOpened == PushCrypto.Content(title: "🏋️ Ganzkörper wartet", body: "Einmal anfangen, dein Plan führt dich durch.", url: "/", tag: "reminder"), "Mitteilung entschlüsselt")
check(PushCrypto.open(pushEnc, key: Data("fedcba9876543210fedcba9876543210".utf8)) == nil, "falscher Schlüssel")
check(PushCrypto.open(pushEnc, key: Data("zu kurz".utf8)) == nil, "Schlüssel zu kurz")
check(PushCrypto.open(String(pushEnc.dropLast(8)) + "AAAAAAA=", key: pushKey) == nil, "veränderte Daten")
check(PushCrypto.open("kein base64", key: pushKey) == nil && PushCrypto.open("", key: pushKey) == nil, "kein Umschlag")

print("Swift-Prüfungen: \(checks) bestanden")
