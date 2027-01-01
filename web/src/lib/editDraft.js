// Entwurf beim Bearbeiten und Nachtragen (L-V05): 300 ms nach jeder Änderung lokal gesichert, höchstens 7 Tage alt.
// Schlüssel `tl-edit-draft:<id|neu>` (Kontodaten: beim Abmelden gelöscht, nicht in DEVICE_KEYS).
export const DRAFT_PREFIX = 'tl-edit-draft:';
export const DRAFT_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
export const DRAFT_DELAY = 300;

const keyOf = (ref) => `${DRAFT_PREFIX}${ref || 'neu'}`;

/** Gespeicherter Entwurf { at, form, step, extra } oder null (zu alt oder kaputt = weg). */
export function readDraft(ref, now = Date.now()) {
	try {
		const d = JSON.parse(localStorage.getItem(keyOf(ref)));
		if (!d?.form || !(d.at > 0)) return null;
		if (now - d.at > DRAFT_MAX_AGE) { localStorage.removeItem(keyOf(ref)); return null; }
		return d;
	} catch {
		return null;
	}
}

export function writeDraft(ref, data, now = Date.now()) {
	try { localStorage.setItem(keyOf(ref), JSON.stringify({ ...data, at: now })); } catch { /* Speicher voll: kein Entwurf */ }
}

export function clearDraft(ref) {
	try { localStorage.removeItem(keyOf(ref)); } catch { /* nichts */ }
}

/** Alte Entwürfe aller Einheiten entfernen (beim Öffnen einer Bearbeitung). */
export function pruneDrafts(now = Date.now()) {
	try {
		for (let i = localStorage.length - 1; i >= 0; i--) {
			const k = localStorage.key(i);
			if (!k?.startsWith(DRAFT_PREFIX)) continue;
			// je Entwurf: Ein unlesbarer bräche sonst das Aufräumen für alle ab und bliebe für immer liegen
			let d = null;
			try { d = JSON.parse(localStorage.getItem(k)); } catch { /* unlesbar: weg */ }
			if (!(d?.at > 0) || now - d.at > DRAFT_MAX_AGE) localStorage.removeItem(k);
		}
	} catch { /* nichts */ }
}

/** Verzögertes Sichern: `schedule(data)` schreibt nach DRAFT_DELAY, `cancel()` verwirft das Ausstehende. */
export function draftWriter(ref, delay = DRAFT_DELAY) {
	let timer = null;
	return {
		schedule(data) {
			clearTimeout(timer);
			timer = setTimeout(() => writeDraft(ref, data), delay);
		},
		cancel() { clearTimeout(timer); timer = null; }
	};
}

/** „Nicht gespeicherte Änderungen von 09:12“ (heute) bzw. „… vom 12.12., 09:12“. */
export function draftText(at, now = new Date()) {
	const d = new Date(at);
	const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
	const today = d.toDateString() === now.toDateString();
	return today ? `Nicht gespeicherte Änderungen von heute, ${hm}` : `Nicht gespeicherte Änderungen vom ${d.getDate()}.${d.getMonth() + 1}., ${hm}`;
}
