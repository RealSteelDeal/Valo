import ActivityKit
import WidgetKit
import SwiftUI

// Live-Aktivität der laufenden Einheit: Sperrbildschirm und Dynamic Island (kompakt, minimal, erweitert).
// Countdowns und Laufzeit zeichnet iOS selbst aus den Zeitpunkten; nach dem Ende einer Pause gilt der Stand als
// überholt (staleDate) und die Ansicht nennt das Ende, statt bei 0:00 stehen zu bleiben.
struct WorkoutLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: WorkoutActivityAttributes.self) { context in
            LockScreenView(title: context.attributes.title, accent: accent(context.attributes.accentHex), state: context.state, stale: context.isStale)
                .padding(16)
                .activityBackgroundTint(Brand.surface)
                .activitySystemActionForegroundColor(Brand.ink)
        } dynamicIsland: { context in
            let tint = accent(context.attributes.accentHex)
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(context.attributes.title).font(.caption).foregroundColor(Brand.muted).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    PulseView(state: context.state, compact: true)
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(context.state.step).font(.subheadline.weight(.semibold)).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        Text(statusText(context.state, stale: context.isStale)).font(.subheadline).foregroundColor(tint)
                        Spacer()
                        ClockView(state: context.state, stale: context.isStale).font(.title3.monospacedDigit().weight(.semibold))
                    }
                }
            } compactLeading: {
                Image(systemName: icon(context.state)).foregroundColor(tint)
            } compactTrailing: {
                ClockView(state: context.state, stale: context.isStale)
                    .font(.caption.monospacedDigit())
                    .frame(maxWidth: 52)
            } minimal: {
                Image(systemName: icon(context.state)).foregroundColor(tint)
            }
        }
    }
}

private func accent(_ hex: String) -> Color {
    let c = LiveFormat.accent(hex)
    return Color(red: c.r, green: c.g, blue: c.b)
}

private func icon(_ state: WorkoutActivityAttributes.ContentState) -> String {
    switch state.mode {
    case "rest": return "hourglass"
    case "timer": return "timer"
    case "hold", "paused": return "pause.fill"
    default: return "figure.strengthtraining.traditional"
    }
}

private func statusText(_ state: WorkoutActivityAttributes.ContentState, stale: Bool) -> String {
    switch state.mode {
    case "rest": return stale ? "Pause vorbei" : "Pause"
    case "timer": return stale ? "Timer abgelaufen" : state.label
    case "hold", "paused": return state.label
    default: return "Einheit läuft"
    }
}

/// Countdown von Pause bzw. Timer, sonst die Laufzeit; steht die Uhr, eine feste Zeit.
private struct ClockView: View {
    let state: WorkoutActivityAttributes.ContentState
    let stale: Bool

    var body: some View {
        let now = Date()
        if (state.mode == "rest" || state.mode == "timer"), !stale, let end = state.endsAt, end > now {
            Text(timerInterval: now...end, countsDown: true).multilineTextAlignment(.trailing)
        } else if let start = state.startedAt {
            Text(start, style: .timer).multilineTextAlignment(.trailing)
        } else {
            Text(LiveFormat.clock(state.elapsed))
        }
    }
}

private struct PulseView: View {
    let state: WorkoutActivityAttributes.ContentState
    let compact: Bool

    var body: some View {
        if let bpm = state.bpm {
            VStack(alignment: .trailing, spacing: 0) {
                HStack(spacing: 4) {
                    Image(systemName: "heart.fill").font(.caption2).foregroundColor(Brand.muted)
                    Text("\(bpm)").font(.subheadline.monospacedDigit().weight(.semibold))
                }
                if !compact, let zone = state.zone {
                    Text(zone).font(.caption2).foregroundColor(Brand.muted).lineLimit(1)
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(state.zone.map { "Puls \(bpm), \($0)" } ?? "Puls \(bpm)")
        }
    }
}

private struct LockScreenView: View {
    let title: String
    let accent: Color
    let state: WorkoutActivityAttributes.ContentState
    let stale: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline) {
                Text(title).font(.caption).foregroundColor(Brand.muted).lineLimit(1)
                Spacer()
                PulseView(state: state, compact: false)
            }
            Text(state.step).font(.headline).foregroundColor(Brand.ink).lineLimit(2)
            HStack(alignment: .firstTextBaseline) {
                Text(statusText(state, stale: stale)).font(.subheadline.weight(.medium)).foregroundColor(accent)
                Spacer()
                ClockView(state: state, stale: stale)
                    .font(.title2.monospacedDigit().weight(.semibold))
                    .foregroundColor(Brand.ink)
            }
        }
    }
}
