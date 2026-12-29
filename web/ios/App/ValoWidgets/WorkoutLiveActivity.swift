import ActivityKit
import WidgetKit
import SwiftUI

// Live-Aktivität der laufenden Einheit: Sperrbildschirm und Dynamic Island (kompakt, minimal, erweitert).
// Links steht, was dran ist, rechts die Zeit, darunter bei Pause und Timer ein Balken. Countdowns, Laufzeit und Balken
// zeichnet iOS selbst aus den Zeitpunkten; ist die Zeit um (staleDate), wechseln die Worte und die Uhr zählt ab dann hoch.
struct WorkoutLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: WorkoutActivityAttributes.self) { context in
            LockScreenView(title: context.attributes.title, now: LiveNow(context))
                .padding(14)
                .activityBackgroundTint(Brand.surface)
                .activitySystemActionForegroundColor(Brand.ink)
        } dynamicIsland: { context in
            let now = LiveNow(context)
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(now.lead, systemImage: now.icon).font(.caption.weight(.semibold)).foregroundColor(now.tint).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    PulseView(state: now.state, compact: true)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 8) {
                        HStack(alignment: .center, spacing: 12) {
                            SubjectView(now: now, showLead: false)
                            Spacer(minLength: 0)
                            ClockBlock(now: now)
                        }
                        CountdownBar(now: now)
                    }
                }
            } compactLeading: {
                Image(systemName: now.icon).foregroundColor(now.tint).accessibilityLabel(now.lead)
            } compactTrailing: {
                ClockText(now: now)
                    .font(.caption.monospacedDigit().weight(.semibold))
                    .minimumScaleFactor(0.7)
                    .frame(maxWidth: 52)
            } minimal: {
                if now.counting {
                    ClockText(now: now)
                        .font(.caption2.monospacedDigit().weight(.semibold))
                        .minimumScaleFactor(0.6)
                        .foregroundColor(now.tint)
                } else {
                    Image(systemName: now.icon).foregroundColor(now.tint).accessibilityLabel(now.lead)
                }
            }
            .keylineTint(now.tint)
        }
    }
}

/// Zustand zum Zeitpunkt des Zeichnens: welche Worte, welche Uhr.
private struct LiveNow {
    let state: WorkoutActivityAttributes.ContentState
    let tint: Color
    let date: Date
    let over: Bool

    init(_ context: ActivityViewContext<WorkoutActivityAttributes>) {
        state = context.state
        tint = Color(LiveFormat.accent(context.attributes.accentHex))
        date = Date()
        over = LiveFormat.isOver(mode: state.mode, endsAt: state.endsAt, stale: context.isStale, now: date)
    }

    /// Eine Zeit läuft gerade ab (nicht: schon um)
    var counting: Bool { (state.mode == "rest" || state.mode == "timer") && !over && state.endsAt != nil }
    var lead: String { word(over ? state.leadOver : nil, state.lead) }
    var cap: String { word(over ? state.capOver : nil, state.cap) }

    private func word(_ first: String?, _ second: String?) -> String {
        if let first, !first.isEmpty { return first }
        return second ?? ""
    }

    var icon: String {
        switch state.mode {
        case "rest": return over ? "play.fill" : "hourglass"
        case "timer": return over ? "checkmark" : "timer"
        case "hold", "paused": return "pause.fill"
        case "done": return "checkmark"
        default: return "figure.strengthtraining.traditional"
        }
    }
}

/// Countdown, danach die Zeit seit dem Ende; ohne Countdown die Laufzeit; steht die Uhr, eine feste Zeit.
private struct ClockText: View {
    let now: LiveNow

    var body: some View {
        if now.counting, let end = now.state.endsAt {
            Text(timerInterval: now.date...end, countsDown: true).multilineTextAlignment(.trailing)
        } else if now.state.mode == "rest" || now.state.mode == "timer", let end = now.state.endsAt {
            Text(end, style: .timer).multilineTextAlignment(.trailing)
        } else if let start = now.state.startedAt {
            Text(start, style: .timer).multilineTextAlignment(.trailing)
        } else {
            Text(LiveFormat.clock(now.state.elapsed))
        }
    }
}

private struct ClockBlock: View {
    let now: LiveNow

    var body: some View {
        VStack(alignment: .trailing, spacing: 0) {
            Text(now.cap).font(.caption).foregroundColor(Brand.muted).lineLimit(1)
            ClockText(now: now)
                .font(.title.monospacedDigit().weight(.semibold))
                .foregroundColor(Brand.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .frame(maxWidth: 116, alignment: .trailing)
        .accessibilityElement(children: .combine)
    }
}

/// Was dran ist: Zustand, Name, Satz
private struct SubjectView: View {
    let now: LiveNow
    let showLead: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            if showLead, !now.lead.isEmpty {
                Text(now.lead).font(.subheadline.weight(.semibold)).foregroundColor(now.tint).lineLimit(1)
            }
            Text(now.state.step)
                .font(.headline)
                .foregroundColor(Brand.ink)
                .lineLimit(2)
                .minimumScaleFactor(0.85)
            if let detail = now.state.detail, !detail.isEmpty {
                Text(detail).font(.subheadline.weight(.medium)).foregroundColor(Brand.muted).lineLimit(1)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

private struct CountdownBar: View {
    let now: LiveNow

    var body: some View {
        if now.counting, let start = now.state.beganAt, let end = now.state.endsAt, start < end {
            ProgressView(timerInterval: start...end, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }
                .progressViewStyle(.linear)
                .tint(now.tint)
                .accessibilityHidden(true)
        }
    }
}

private struct PulseView: View {
    let state: WorkoutActivityAttributes.ContentState
    let compact: Bool

    var body: some View {
        if let bpm = state.bpm {
            HStack(spacing: 4) {
                if !compact, let zone = state.zone {
                    Text(zone).font(.caption).foregroundColor(Brand.muted).lineLimit(1)
                }
                Image(systemName: "heart.fill").font(.caption2).foregroundColor(Brand.muted)
                Text("\(bpm)").font(.caption.monospacedDigit().weight(.semibold)).foregroundColor(Brand.ink)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(state.zone.map { "Puls \(bpm), \($0)" } ?? "Puls \(bpm)")
        }
    }
}

private struct LockScreenView: View {
    let title: String
    let now: LiveNow

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(title).font(.caption).foregroundColor(Brand.muted).lineLimit(1)
                if let count = now.state.count, !count.isEmpty {
                    Text(count).font(.caption.monospacedDigit()).foregroundColor(Brand.muted).layoutPriority(1)
                        .accessibilityLabel("Schritt \(count.replacingOccurrences(of: "/", with: " von "))")
                }
                Spacer(minLength: 8)
                PulseView(state: now.state, compact: false).layoutPriority(1)
            }
            HStack(alignment: .center, spacing: 12) {
                SubjectView(now: now, showLead: true)
                Spacer(minLength: 0)
                ClockBlock(now: now)
            }
            CountdownBar(now: now)
        }
    }
}
