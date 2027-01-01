// „Alte Einträge prüfen“ (L-E05, Muster M-08): Seit dem Ausrollen am 16. 12. 2026 steht der Gewichtsbezug am Feld („kg je
// Hantel“, „kg mit Stange“). Bis einschließlich 16. 12. eingetragene Gewichte können anders gemeint gewesen sein (z. B. beide Kurzhanteln zusammen).
// Keine Datenmigration (sie trüge Werte eines Kontos ins Repo und passt nicht zu mehreren Konten): Die App zeigt die
// alten Einträge je Übung, der Nutzer entscheidet je Tag, korrigiert wird über den Bearbeiten-Weg (edit.js).
// Rein bis auf nichts: kein Zugriff auf Netz oder Speicher.
import { serverDate } from './dates.js';
import { loadRefOf } from './loadRef.js';
import { trackingOf } from './exercises.js';
import { isWork } from './sets.js';
import { num, numIn } from './edit.js';
import { plateDefault } from './plates.js';
import { numDe } from './num.js';

/** Einträge vor diesem Zeitpunkt (17. 12. 2026, 0 Uhr Ortszeit), also bis einschließlich 16. 12. (Tag des Ausrollens), gelten als „alt“. */
export const REVIEW_BEFORE = new Date(2026, 11, 17).getTime();
/** Bezüge, deren Wort sich geändert hat (vorher nur „kg“). */
export const REVIEW_REFS = ['per_dumbbell', 'total'];

const day = (iso, now) => {
	const d = serverDate(iso);
	return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear() === now.getFullYear() ? '' : d.getFullYear()}`;
};
const kgText = (kg) => `${numDe(kg)} kg`;

/**
 * Einträge einer Übung vor `before`, neueste zuerst: [{ id, pending, started, day, text, kgs }]. `text` fasst die Gewichte
 * der Arbeitssätze zusammen („32 kg · 30 kg“), ohne Arbeitssatz die aller Sätze. `day` nennt das Jahr nur, wenn es
 * nicht das von `now` ist. Aus Strong oder Hevy Übernommenes (`imported`) fehlt: Dort ist der Bezug beim Übernehmen gefragt.
 */
export function reviewRows(entries, key, before = REVIEW_BEFORE, now = new Date()) {
	return (entries || [])
		.filter((e) => !e.imported && +serverDate(e.started) < before && (e.sets || []).some((s) => s.key === key))
		.sort((a, b) => serverDate(b.started) - serverDate(a.started))
		.map((e) => {
			const sets = e.sets.filter((s) => s.key === key);
			const work = sets.filter(isWork);
			const kgs = [...new Set((work.length ? work : sets).map((s) => Number(s.kg) || 0))].sort((a, b) => b - a);
			const n = sets.length;
			return { id: e.id, pending: !!e.pending, started: e.started, day: day(e.started, now), kgs, text: `${kgs.map(kgText).join(' · ')} (${n === 1 ? '1 Satz' : `${n} Sätze`})` };
		});
}

/**
 * Wahl je Tag. Erster Eintrag „stimmt“ ändert nichts; der zweite rechnet um: je Hantel „war gesamt, halbieren“,
 * mit Stange „ohne Stange, + 20 kg“ (Leergewicht aus dem Scheibenrechner, sonst Vorbelegung nach Ausrüstung, (G)).
 * → [{ key, label }] und `fix(kg)`; ohne Umrechnung (anderer Bezug) null.
 */
export function reviewChoices(ex, setup = null) {
	const ref = loadRefOf(ex, trackingOf(ex));
	if (ref === 'per_dumbbell') return { ref, options: [{ key: 'ok', label: 'Stimmt (je Hantel)' }, { key: 'fix', label: 'War gesamt, halbieren' }], fix: (kg) => Math.round((kg / 2) * 100) / 100 };
	if (ref === 'total') {
		const base = Number((setup || plateDefault(ex))?.base) || 0;
		if (!base) return { ref, options: [{ key: 'ok', label: 'Stimmt (mit Stange)' }], fix: null };
		return { ref, options: [{ key: 'ok', label: 'Stimmt (mit Stange)' }, { key: 'fix', label: `Ohne Stange, + ${kgText(base)}` }], fix: (kg) => Math.round((kg + base) * 100) / 100 };
	}
	return null;
}

/** Gewichte aller Sätze der Übung `key` im Formular (edit.js) umrechnen; Eigengewicht/Zeit unverändert. → Anzahl. */
export function applyFix(form, key, fix) {
	const ex = form.exercises.find((x) => x.key === key);
	if (!ex || !fix || ex.tracking === 'bodyweight' || ex.tracking === 'time') return 0;
	let n = 0;
	for (const s of ex.sets) {
		const kg = num(s.kg);
		if (!Number.isFinite(kg)) continue;
		s.kg = numIn(fix(kg));
		n++;
	}
	return n;
}

/** Übungen mit geändertem Bezug und alten Einträgen (für die Hinweiszeile), sortiert nach Name. → [{ key, name, n }] */
export function reviewCandidates(entries, exercises, before = REVIEW_BEFORE, done = {}) {
	const out = [];
	for (const ex of exercises || []) {
		if (ex.kind !== 'kraft' || done[ex.key] || !REVIEW_REFS.includes(loadRefOf(ex, trackingOf(ex)))) continue;
		const n = reviewRows(entries, ex.key, before).length;
		if (n) out.push({ key: ex.key, name: ex.name, n });
	}
	return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

const CHECKED = 'tl-loadref-checked';
/** Schon geprüfte Übungen ({ key: 'JJJJ-MM-TT' }), am Gerät je Konto. */
export function readChecked() {
	try {
		const v = JSON.parse(localStorage.getItem(CHECKED));
		return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
	} catch { return {}; }
}
export function markChecked(key) {
	const v = readChecked();
	v[key] = new Date().toISOString().slice(0, 10);
	try { localStorage.setItem(CHECKED, JSON.stringify(v)); } catch { /* voll */ }
}
