import { pauseSpans, weekdayDay } from './progressField.js';
import { reasonOf, reasonLabel } from './breakNotes.js';

// Pausen als Zeilen in Verlauf ▸ Einheiten (Lukas 22. 12. 2026, Konzept wochenplan-pause.md 3.5): nur begonnene Pausen
// (Beginn bis heute), eine geplante steht erst ab ihrem Beginn da. Titel ist der freiwillige Grund, sonst „Pause“.

const day = (k) => {
	const [y, m, d] = k.split('-').map(Number);
	return new Date(y, m - 1, d);
};

/** Was die Pause ausgesetzt hat, in Wörtern der Wortliste: „2× Kraft, 60 min Ausdauer pausiert“ bzw. ''. */
export function offText(off) {
	let kraft = 0;
	let zone2 = 0;
	for (const w of Object.values(off || {})) {
		kraft += w.kraft || 0;
		zone2 += w.zone2 || 0;
	}
	const parts = [kraft && `${kraft}× Kraft`, zone2 && `${zone2}\u00a0min Ausdauer`].filter(Boolean);
	return parts.length ? `${parts.join(', ')} pausiert` : '';
}

/**
 * Zeilen für die Liste (rein): → [{ pause: { from, to, reason, title, when, line, current }, href, started }], `started`
 * ist der Beginn (sortiert wie eine Einheit an diesem Tag), `href` nur als eindeutiger Schlüssel (Beginn und `at`: eine ältere Wochen-Pause kann denselben Beginn haben).
 */
export function pauseRows(prog, notes, today) {
	return pauseSpans(prog)
		.filter((p) => p.from <= today)
		.map((p) => {
			const reason = reasonOf(notes, p.from, p.to);
			const when = p.from === p.to ? weekdayDay(p.from) : `${weekdayDay(p.from)} bis ${weekdayDay(p.to)}`;
			return {
				pause: { from: p.from, to: p.to, reason, title: reasonLabel(reason) || 'Pause', when, line: [offText(p.off), 'Serie bleibt'].filter(Boolean).join(' · '), current: p.to >= today },
				href: `pause:${p.from}:${p.at}`,
				started: day(p.from)
			};
		});
}

/** Prüfer Tag → Pause mit Grund ({ from, reason }) bzw. null, für den Kalender. */
export function pauseOnDay(prog, notes) {
	const spans = pauseSpans(prog);
	return (k) => {
		const p = spans.find((s) => s.from <= k && k <= s.to);
		return p ? { from: p.from, to: p.to, reason: reasonOf(notes, p.from, p.to) } : null;
	};
}
