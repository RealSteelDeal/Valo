// Cardio-Rückmeldung (rein, 9. 12. 2026): Vergleich des Hauptteils mit dem letzten Mal am selben Gerät („gehalten“,
// „besser“) und ein Anstoß fürs nächste Mal. Alle Regeln und Schwellen sind Gestaltungsentscheidungen (G), keine
// geprüfte Quelle. Quelle sind nur echte Cardio-Teile (`cardioParts`); nichts davon geht in Mitteilungen, CSV,
// Apple Health oder Push.
import { activityLabel } from './cardio.js';
import { METRICS, metricValue, metricText } from './cardioStats.js';

const NB = '\u00a0';
// „Gehalten“: höchstens 2 % unter dem letzten Mal (Rundung am Display), mehr als der letzte Wert = besser (G)
export const HOLD_TOLERANCE = 0.02;
// Anstoß Dauer: +10 %, mindestens 1 min, bis zu dieser Dauer; darüber nur noch Intensität (G)
export const NUDGE_MINUTES_STEP = 0.1;
export const NUDGE_MINUTES_MAX = 60;
// Höchstens so viele Zeilen in der Zusammenfassung (G)
export const FEEDBACK_LIMIT = 2;
// Intensität je Gerät in der Reihenfolge der Nennung; `step` = kleiner Schritt für den Anstoß (ohne = nie Ziel)
const INTENSITY = {
	rad: [['watts', 5], ['rpm']],
	rudern: [['watts', 5]],
	crosstrainer: [['level', 1], ['spm', 2], ['watts', 5]],
	laufband_gehen: [['speed', 0.2]],
	laufband_laufen: [['speed', 0.2]],
	laufband: [['speed', 0.2]],
	gehen: [['pace', -5 / 60]],
	laufen: [['pace', -5 / 60]]
};
const LEVEL_MAX = 30;

const isMain = (p) => !p.role || p.role === 'main';
const sameKind = (a, b) => !a.kind || !b.kind || a.kind === b.kind;
const better = (key, a, b) => (METRICS[key].lower ? a < b : a > b);
const held = (key, a, b) => (METRICS[key].lower ? a <= b * (1 + HOLD_TOLERANCE) : a >= b * (1 - HOLD_TOLERANCE));
const min = (v) => `${Math.round(v)}${NB}min`;
const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} und ${a.at(-1)}` : a[0] || '');

/** Vergleichbare Werte zweier Teile: Dauer und jede Intensität, die beide tragen. */
function compare(now, prev) {
	const rows = [{ key: 'minutes', now: now.minutes, prev: prev.minutes }];
	for (const [key] of INTENSITY[now.device] || []) {
		const a = metricValue(now, key);
		const b = metricValue(prev, key);
		if (a > 0 && b > 0) rows.push({ key, now: a, prev: b });
	}
	return rows.map((r) => ({ ...r, state: better(r.key, r.now, r.prev) ? 'better' : held(r.key, r.now, r.prev) ? 'held' : 'less' }));
}

const betterText = (r) => {
	if (r.key === 'minutes') return `${min(r.now - r.prev)} länger`;
	if (r.key === 'level') return `Stufe${NB}${r.now} statt ${r.prev}`;
	if (r.key === 'pace') return `${metricText('pace', r.now)} statt ${METRICS.pace.fmt(r.prev)}`;
	return `${metricText(r.key, r.now)} statt ${Number(r.prev).toLocaleString('de-AT', { maximumFractionDigits: 1 })}`;
};
const valueText = (r) => (r.key === 'minutes' ? min(r.now) : metricText(r.key, r.now));
const prevText = (r) => (r.key === 'minutes' ? min(r.prev) : metricText(r.key, r.prev));

/**
 * Anstoß nach einem Teil: genau eine Stellschraube. War der Teil heute länger als zuletzt (bzw. schon lang genug),
 * die Intensität einen kleinen Schritt, sonst die Dauer; ohne Intensitätswert immer die Dauer. → { field, value, text } | null
 */
export function nudgeAfter(part, rows = []) {
	const longer = rows.find((r) => r.key === 'minutes')?.state === 'better';
	const steps = (INTENSITY[part.device] || []).filter(([, step]) => step).map(([key, step]) => ({ key, step, value: metricValue(part, key) })).filter((x) => x.value > 0);
	const up = steps[0];
	const canUp = up && !(up.key === 'level' && up.value >= LEVEL_MAX);
	if (canUp && (longer || part.minutes >= NUDGE_MINUTES_MAX)) {
		const value = Math.round((up.value + up.step) * 100) / 100;
		const text = up.key === 'level' ? `Stufe${NB}${value} probieren` : up.key === 'pace' ? `${metricText('pace', value)} probieren` : `${metricText(up.key, value)} statt ${Number(up.value).toLocaleString('de-AT', { maximumFractionDigits: 1 })}`;
		return { field: up.key, value, text };
	}
	if (part.minutes >= NUDGE_MINUTES_MAX) return null;
	const value = Math.round(part.minutes) + Math.max(1, Math.round(part.minutes * NUDGE_MINUTES_STEP));
	return { field: 'minutes', value, text: `${min(value)} statt ${Math.round(part.minutes)}` };
}

/** Rückmeldung eines Teils gegen den letzten Hauptteil am selben Gerät davor; null ohne Vergleich. */
export function partFeedback(part, before = []) {
	if (!part?.device || !isMain(part)) return null;
	// gleiche Art der Einheit: Ausdauer nach der Kraft (20 min) wird nicht am Ausdauertag (45 min) gemessen (G)
	const prev = before.filter((p) => p.device === part.device && isMain(p) && sameKind(p, part) && p.date < part.date).at(-1);
	if (!prev) return null;
	const rows = compare(part, prev);
	const less = rows.filter((r) => r.state === 'less');
	const more = rows.filter((r) => r.state === 'better');
	const same = rows.filter((r) => r.state === 'held');
	const name = activityLabel(part.device) || part.device;
	if (less.length) {
		// Kein Tadel: nur die Gegenüberstellung, der Anstoß führt zurück zum letzten Stand
		return {
			key: part.device, device: part.device, name, state: 'less',
			text: `Heute ${rows.map(valueText).join(`${NB}· `)}, zuletzt ${rows.map(prevText).join(`${NB}· `)}.`,
			nudge: { field: 'back', value: 0, text: `wieder ${rows.map(prevText).join(`${NB}· `)}` }
		};
	}
	const text = more.length
		? `Besser als zuletzt: ${list(more.map(betterText))}${same.length ? `, ${list(same.map(valueText))} gehalten` : ''}.`
		: `Wieder geschafft: ${rows.map(valueText).join(`${NB}· `)} wie zuletzt.`;
	return { key: part.device, device: part.device, name, state: more.length ? 'better' : 'held', text, nudge: nudgeAfter(part, rows) };
}

/**
 * Rückmeldungen der gerade gespeicherten Teile: je Gerät der längste Hauptteil, höchstens FEEDBACK_LIMIT.
 * `quiet` (gedämpft bzw. ärztlich zu klären): ohne Anstoß zu mehr, die Zeile bleibt.
 */
export function cardioFeedback(fresh = [], before = [], { quiet = false } = {}) {
	const byDevice = new Map();
	for (const p of fresh.filter(isMain)) if (!byDevice.has(p.device) || p.minutes > byDevice.get(p.device).minutes) byDevice.set(p.device, p);
	return [...byDevice.values()].map((p) => partFeedback(p, before)).filter(Boolean).slice(0, FEEDBACK_LIMIT)
		.map((f) => (quiet && f.state !== 'less' ? { ...f, nudge: null } : f));
}

/** Anstoß für heute auf der Timer-Karte: aus dem letzten Hauptteil am Gerät gegen den davor; '' ohne. */
export function todayNudge(parts = [], device, kind = '') {
	const own = parts.filter((p) => p.device === device && isMain(p) && sameKind(p, { kind }));
	const last = own.at(-1);
	if (!last) return '';
	const f = partFeedback(last, own.slice(0, -1));
	return (f ? f.nudge : nudgeAfter(last))?.text || '';
}
