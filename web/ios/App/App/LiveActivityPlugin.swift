import Foundation
import Capacitor
#if canImport(ActivityKit)
import ActivityKit
#endif

// Live-Aktivität „Einheit läuft“ (Sperrbildschirm, Dynamic Island), rein lokal: kein Push-Token, kein Server.
// Die Seite meldet den Zustand nur bei Ereignissen (liveActivity.js); Countdowns zeichnet iOS selbst. Den Puls gibt
// der Gurt-Recorder direkt weiter, auch bei gesperrtem Bildschirm, sparsam gedrosselt (LiveFormat.shouldSend).
@objc(LiveActivityPlugin)
public class LiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiveActivityPlugin"
    public let jsName = "LiveActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise)
    ]

    @objc func status(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) {
            call.resolve(["state": ActivityAuthorizationInfo().areActivitiesEnabled ? "on" : "off"])
        } else {
            call.resolve(["state": "unsupported"])
        }
    }

    @objc func update(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.reject("Live-Aktivitäten gibt es ab iOS 16.2")
            return
        }
        let input = LiveInput(
            title: call.getString("title") ?? "Einheit",
            accent: call.getString("accent") ?? "",
            session: call.getString("session") ?? "",
            state: WorkoutActivityAttributes.ContentState(
                step: call.getString("step") ?? "",
                detail: call.getString("detail"),
                count: call.getString("count"),
                mode: call.getString("mode") ?? "run",
                lead: call.getString("lead"),
                cap: call.getString("cap"),
                leadOver: call.getString("leadOver"),
                capOver: call.getString("capOver"),
                startedAt: Self.date(call.getDouble("startedAt")),
                beganAt: Self.date(call.getDouble("beganAt")),
                endsAt: Self.date(call.getDouble("endsAt")),
                elapsed: call.getInt("elapsed") ?? 0,
                bpm: nil,
                zone: nil
            ),
            showHr: call.getBool("hr") ?? false,
            zoneLow: call.getInt("zoneLow") ?? 0,
            zoneHigh: call.getInt("zoneHigh") ?? 0,
            zoneText: (call.getObject("zoneText") ?? [:]).compactMapValues { $0 as? String }
        )
        Task { @MainActor in
            do {
                try await WorkoutLiveActivityController.shared.update(input)
                call.resolve()
            } catch {
                call.reject("Live-Aktivität ließ sich nicht starten")
            }
        }
    }

    @objc func end(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.resolve()
            return
        }
        Task { @MainActor in
            await WorkoutLiveActivityController.shared.end()
            call.resolve()
        }
    }

    /// Millisekunden seit 1970 → Datum; 0 oder fehlend = kein Datum.
    private static func date(_ ms: Double?) -> Date? {
        guard let ms, ms > 0 else { return nil }
        return Date(timeIntervalSince1970: ms / 1000)
    }
}

@available(iOS 16.2, *)
struct LiveInput {
    var title: String
    var accent: String
    var session: String
    var state: WorkoutActivityAttributes.ContentState
    var showHr: Bool
    var zoneLow: Int
    var zoneHigh: Int
    var zoneText: [String: String]
}

@available(iOS 16.2, *)
@MainActor
final class WorkoutLiveActivityController {
    static let shared = WorkoutLiveActivityController()

    private var activity: Activity<WorkoutActivityAttributes>?
    private var state: WorkoutActivityAttributes.ContentState?
    private var showHr = false
    private var zoneLow = 0
    private var zoneHigh = 0
    private var zoneText: [String: String] = [:]
    private var lastBpm: Int?
    private var lastZone: String?
    private var lastSent = Date.distantPast
    private var pulseToken = 0
    /// Einheit, deren Aktivität weggewischt wurde: Sie kommt für diese Einheit nicht wieder (nur im Arbeitsspeicher).
    private var dismissed: String?

    private init() {}

    /// Noch auf dem Sperrbildschirm? Nach dem `staleDate` heißt der Zustand `.stale`, die Aktivität läuft aber weiter.
    private static func isShown(_ activity: Activity<WorkoutActivityAttributes>) -> Bool {
        switch activity.activityState {
        case .ended, .dismissed: return false
        default: return true
        }
    }

    func update(_ input: LiveInput) async throws {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            await end()
            throw LiveError.disabled
        }
        showHr = input.showHr
        zoneLow = input.zoneLow
        zoneHigh = input.zoneHigh
        zoneText = input.zoneText
        var next = input.state
        if showHr {
            next.bpm = state?.bpm
            next.zone = zoneName(next.bpm)
        } else {
            lastBpm = nil
            lastZone = nil
        }

        // Weggewischt: für diese Einheit nicht wieder aufdrängen. Vom System beendet (nach 8 h): neu starten.
        if let current = activity, !Self.isShown(current) {
            if current.activityState == .dismissed { dismissed = input.session }
            activity = nil
        }
        if let dismissed, !dismissed.isEmpty, dismissed == input.session {
            state = next
            return
        }
        // Nach einem Neustart der App läuft die Aktivität weiter: übernehmen statt eine zweite zu starten.
        if activity == nil {
            let running = Activity<WorkoutActivityAttributes>.activities.filter(Self.isShown)
            activity = running.first(where: { $0.attributes.title == input.title && $0.attributes.accentHex == input.accent })
            for other in running where other.id != activity?.id {
                await other.end(nil, dismissalPolicy: .immediate)
            }
        } else if activity?.attributes.title != input.title || activity?.attributes.accentHex != input.accent {
            await end()
        }

        let content = ActivityContent(state: next, staleDate: Self.staleDate(next))
        if let activity {
            await activity.update(content)
        } else {
            let attributes = WorkoutActivityAttributes(title: input.title, accentHex: input.accent)
            activity = try Activity<WorkoutActivityAttributes>.request(attributes: attributes, content: content, pushType: nil)
        }
        // auch nach dem Übernehmen einer laufenden Aktivität (Neustart der App mitten in der Einheit)
        HeartRateRecorder.shared.onLiveHeartRate = { bpm in
            Task { @MainActor in await WorkoutLiveActivityController.shared.heartRate(bpm) }
        }
        // ein Pulswert, der während der Wartezeiten oben ankam, bleibt stehen
        if showHr {
            next.bpm = state?.bpm ?? next.bpm
            next.zone = zoneName(next.bpm)
        }
        state = next
    }

    func end() async {
        HeartRateRecorder.shared.onLiveHeartRate = nil
        pulseToken += 1
        for running in Activity<WorkoutActivityAttributes>.activities {
            await running.end(nil, dismissalPolicy: .immediate)
        }
        activity = nil
        state = nil
        dismissed = nil
        lastBpm = nil
        lastZone = nil
    }

    /// Wert vom Gurt. Nach 30 s ohne neuen Wert verschwindet die Pulszeile.
    func heartRate(_ bpm: Int) async {
        guard showHr, let activity, var next = state else { return }
        pulseToken += 1
        let token = pulseToken
        DispatchQueue.main.asyncAfter(deadline: .now() + LiveFormat.pulseTimeout) { [weak self] in
            Task { @MainActor in await self?.pulseLost(token) }
        }
        let key = LiveFormat.zoneKey(bpm: bpm, low: zoneLow, high: zoneHigh)
        let now = Date()
        guard LiveFormat.shouldSend(bpm: bpm, zone: key, lastBpm: lastBpm, lastZone: lastZone, since: now.timeIntervalSince(lastSent)) else { return }
        next.bpm = bpm
        next.zone = zoneName(bpm)
        lastBpm = bpm
        lastZone = key
        lastSent = now
        state = next
        await activity.update(ActivityContent(state: next, staleDate: Self.staleDate(next)))
    }

    private func pulseLost(_ token: Int) async {
        guard token == pulseToken, let activity, var next = state, next.bpm != nil else { return }
        next.bpm = nil
        next.zone = nil
        lastBpm = nil
        lastZone = nil
        state = next
        await activity.update(ActivityContent(state: next, staleDate: Self.staleDate(next)))
    }

    /// Zonentext nur bei Ausdauer: für andere Schritte schickt die Seite keine Grenzen.
    private func zoneName(_ bpm: Int?) -> String? {
        bpm.flatMap { LiveFormat.zoneKey(bpm: $0, low: zoneLow, high: zoneHigh) }.flatMap { zoneText[$0] }
    }

    private static func staleDate(_ s: WorkoutActivityAttributes.ContentState) -> Date? {
        LiveFormat.staleDate(mode: s.mode, endsAt: s.endsAt, now: Date())
    }

    enum LiveError: Error { case disabled }
}
