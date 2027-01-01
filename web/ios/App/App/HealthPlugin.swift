import Foundation
import Capacitor
import HealthKit

// Apple Health: Einheiten als Workout eintragen (Dauer, geschätzte aktive kcal, Pulsverlauf vom Gurt)
// und das neueste Körpergewicht sowie auf Tipp den Puls eines Zeitraums lesen. Mehr Rechte fragt die App nicht an.
@objc(HealthPlugin)
public class HealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HealthPlugin"
    public let jsName = "Health"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveWorkout", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "latestWeight", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pulseAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pulseByMinute", returnType: CAPPluginReturnPromise)
    ]

    private let store = HKHealthStore()
    private let energy = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned)!
    private let heartRate = HKQuantityType.quantityType(forIdentifier: .heartRate)!
    private let bodyMass = HKQuantityType.quantityType(forIdentifier: .bodyMass)!
    private let bpmUnit = HKUnit.count().unitDivided(by: .minute())

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": HKHealthStore.isHealthDataAvailable()])
    }

    @objc func requestAuthorization(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { return call.reject("Health ist auf diesem Gerät nicht verfügbar") }
        let share: Set<HKSampleType> = [HKObjectType.workoutType(), energy, heartRate]
        store.requestAuthorization(toShare: share, read: [bodyMass, heartRate]) { ok, error in
            if error != nil { return call.reject(Self.failText(error, "Health hat die Freigabe nicht geöffnet")) }
            // iOS verrät nicht, ob Lesen erlaubt wurde; ok heißt nur: der Dialog wurde beantwortet.
            call.resolve(["ok": ok, "canWrite": self.store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized])
        }
    }

    /// Feste deutsche Sätze: die Meldungen von HealthKit sind englisch und gingen roh in die App (SW-16).
    private static func failText(_ error: Error?, _ fallback: String) -> String {
        switch (error as? HKError)?.code {
        case .errorDatabaseInaccessible: return "Health ist gesperrt, solange das iPhone gesperrt ist"
        case .errorAuthorizationDenied, .errorAuthorizationNotDetermined: return "Health ist für diese App nicht freigegeben"
        default: return fallback
        }
    }

    /// Im Systemdialog sind Einheiten, Energie und Puls einzeln schaltbar. Ein Wert ohne Freigabe ließe das ganze
    /// Workout scheitern, also gehen nur freigegebene Arten mit (SW-04).
    private func canShare(_ type: HKObjectType) -> Bool { store.authorizationStatus(for: type) == .sharingAuthorized }

    /// { kind, start, end (ms), kcal?, hrStart (ms), hrStep (s), hr: [bpm|null], id }
    @objc func saveWorkout(_ call: CAPPluginCall) {
        guard let startMs = call.getDouble("start"), let endMs = call.getDouble("end"), endMs > startMs else {
            return call.reject("Start/Ende fehlen")
        }
        let start = Date(timeIntervalSince1970: startMs / 1000)
        let end = Date(timeIntervalSince1970: endMs / 1000)
        let config = HKWorkoutConfiguration()
        config.activityType = call.getString("kind") == "kraft" ? .traditionalStrengthTraining : .mixedCardio
        config.locationType = .indoor

        var samples: [HKSample] = []
        if let kcal = call.getDouble("kcal"), kcal > 0, canShare(energy) {
            samples.append(HKQuantitySample(type: energy, quantity: HKQuantity(unit: .kilocalorie(), doubleValue: kcal), start: start, end: end))
        }
        let hrStartMs = call.getDouble("hrStart") ?? startMs
        let step = call.getDouble("hrStep") ?? 5
        let hr = canShare(heartRate) ? call.getArray("hr") ?? [] : []
        for (i, value) in hr.enumerated() {
            guard let bpm = (value as? NSNumber)?.doubleValue, bpm > 0 else { continue }
            let s = Date(timeIntervalSince1970: hrStartMs / 1000 + Double(i) * step)
            let e = min(s.addingTimeInterval(step), end)
            guard s >= start, e > s else { continue }
            samples.append(HKQuantitySample(type: heartRate, quantity: HKQuantity(unit: bpmUnit, doubleValue: bpm), start: s, end: e))
        }

        let builder = HKWorkoutBuilder(healthStore: store, configuration: config, device: .local())
        let fail: (Error?) -> Void = { error in
            builder.discardWorkout()
            call.reject(Self.failText(error, "Speichern in Health fehlgeschlagen"))
        }
        builder.beginCollection(withStart: start) { ok, error in
            guard ok else { return fail(error) }
            let finish = {
                builder.addMetadata([HKMetadataKeyExternalUUID: call.getString("id") ?? UUID().uuidString]) { _, _ in
                    builder.endCollection(withEnd: end) { ok, error in
                        guard ok else { return fail(error) }
                        builder.finishWorkout { workout, error in
                            guard workout != nil else { return fail(error) }
                            call.resolve(["saved": true, "samples": samples.count])
                        }
                    }
                }
            }
            if samples.isEmpty { return finish() }
            // Auch wenn HealthKit die Werte abweist: das Workout mit seiner Dauer bleibt
            builder.add(samples) { _, _ in finish() }
        }
    }

    @objc func latestWeight(_ call: CAPPluginCall) {
        let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
        let query = HKSampleQuery(sampleType: bodyMass, predicate: nil, limit: 1, sortDescriptors: [sort]) { _, results, error in
            if error != nil { return call.reject(Self.failText(error, "Gewicht aus Health nicht lesbar")) }
            guard let sample = results?.first as? HKQuantitySample else { return call.resolve([:]) }
            call.resolve([
                "kg": sample.quantity.doubleValue(for: .gramUnit(with: .kilo)),
                "date": Int(sample.endDate.timeIntervalSince1970 * 1000)
            ])
        }
        store.execute(query)
    }

    /// Zeigt iOS beim nächsten Lesen des Pulses seinen Dialog? { ask }
    @objc func pulseAccess(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { return call.reject("Health ist auf diesem Gerät nicht verfügbar") }
        store.getRequestStatusForAuthorization(toShare: [], read: [heartRate]) { status, error in
            if error != nil { return call.reject(Self.failText(error, "Puls aus Health nicht lesbar")) }
            call.resolve(["ask": status == .shouldRequest])
        }
    }

    /// { start, end (ms) } → { minutes: [{ minute, bpm }] }, nur Minuten mit Messwert. Ob Lesen erlaubt ist, verrät iOS
    /// nicht: ohne Freigabe fehlen die Werte anderer Quellen, als gäbe es keine. Health mittelt je Minute selbst, auch über mehrere Quellen.
    @objc func pulseByMinute(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { return call.reject("Health ist auf diesem Gerät nicht verfügbar") }
        guard let startMs = call.getDouble("start"), let endMs = call.getDouble("end"), endMs > startMs else {
            return call.reject("Start/Ende fehlen")
        }
        let start = Date(timeIntervalSince1970: startMs / 1000)
        let end = Date(timeIntervalSince1970: endMs / 1000)
        store.requestAuthorization(toShare: [], read: [heartRate]) { _, error in
            if error != nil { return call.reject(Self.failText(error, "Health hat die Freigabe nicht geöffnet")) }
            let query = HKStatisticsCollectionQuery(
                quantityType: self.heartRate,
                quantitySamplePredicate: HKQuery.predicateForSamples(withStart: start, end: end, options: []),
                options: .discreteAverage,
                anchorDate: start,
                intervalComponents: DateComponents(minute: 1)
            )
            query.initialResultsHandler = { _, results, error in
                guard let results = results else { return call.reject(Self.failText(error, "Puls aus Health nicht lesbar")) }
                var minutes: [[String: Any]] = []
                for entry in results.statistics() where entry.startDate >= start && entry.startDate < end {
                    guard let average = entry.averageQuantity() else { continue }
                    let minute = Int((entry.startDate.timeIntervalSince(start) / 60).rounded())
                    minutes.append(["minute": minute, "bpm": average.doubleValue(for: self.bpmUnit)])
                }
                call.resolve(["minutes": minutes])
            }
            self.store.execute(query)
        }
    }
}
