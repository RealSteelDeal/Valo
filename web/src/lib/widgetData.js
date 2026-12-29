// Widget „Valo heute“ (iPhone-App, iOS-Phase 25. 12. 2026): Was das Widget auf dem Home-Bildschirm zeigt, rechnet die
// Web-Seite und legt es über das native Modul „Widget“ im gemeinsamen Bereich von App und Widget ab (App Group).
// Das Widget ist für andere sichtbar: nur Routinenname, Uhrzeit, Art und der Stand zum Soll – nie Profil, Körper,
// Einschränkungen, Puls, Notizen oder Übungen (widgetData.test.js prüft die Schlüssel).
import { isNative, hasPlugin, nativePlugin } from './platform.js';
import { dayKey, weekdayMon } from './dates.js';
import { planOn, routineFor, isOptional } from './schedule.js';
import { routineLabel } from './routineName.js';
import { weekStart } from './stats.js';

export const WIDGET_DAYS = 8;
const TITLE_MAX = 40;

const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/**
 * Stand für das Widget (rein). `days`: offene Termine ab heute (höchstens 8 Tage, der früheste je Tag; Pausentage und Tage
 * ohne Routine fehlen), damit das Widget auch ohne geöffnete App an den nächsten Tagen stimmt. `slots`: die Woche aus
 * `weekSlots` (today.js) mit dem, was schon erledigt ist: ein vorgezogener Termin steht nicht mehr als offen da. Ist heute
 * alles erledigt, steht der erledigte Termin da und `done` nennt den Tag; schon an einem anderen Tag Erledigtes fehlt. `week`: Stand zum Soll der Woche von `start`
 * (Montag) bis `end` (Sonntag); danach zählt das Widget bei null mit demselben Soll weiter. `tint`: Farben der App (Hex).
 */
export function widgetPayload({ plan = [], list = [], slots = [], week = null, now = new Date(), paused = () => false, tint = null } = {}) {
	const days = [];
	let done = '';
	for (let i = 0; i < WIDGET_DAYS; i++) {
		const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
		const key = dayKey(d);
		if (paused(key)) continue;
		const own = (slots.find((x) => x.key === key)?.slots || planOn(plan, d).map((entry) => ({ entry, done: null })))
			.map((x) => ({ ...x, routine: routineFor(x.entry, list) })).filter((x) => x.routine);
		const slot = own.find((x) => !x.done) || (i === 0 ? own.findLast((x) => x.doneOn === weekdayMon(d)) : null);
		if (!slot) continue;
		if (slot.done) done = key;
		const kind = slot.routine.kind === 'ausdauer' ? 'ausdauer' : 'kraft';
		days.push({ date: key, time: String(slot.entry.time || ''), title: cut(routineLabel(slot.routine.name), TITLE_MAX), kind, bonus: isOptional(slot.entry) });
	}
	const out = { v: 1, at: now.toISOString(), days, done, ...(tint ? { tint } : {}) };
	if (week && (week.kraftSoll || week.soll)) {
		out.week = {
			start: dayKey(weekStart(now)),
			end: dayKey(new Date(weekStart(now).getFullYear(), weekStart(now).getMonth(), weekStart(now).getDate() + 6)),
			kraft: Math.max(0, Math.round(week.kraft || 0)),
			kraftSoll: Math.max(0, Math.round(week.kraftSoll || 0)),
			min: Math.max(0, Math.round(week.zone2 || 0)),
			minSoll: Math.max(0, Math.round(week.soll || 0))
		};
	}
	return out;
}

export const widgetSupported = () => !!globalThis.__tlWidget || isNative();

async function plugin() {
	if (globalThis.__tlWidget) return globalThis.__tlWidget;
	if (!hasPlugin('Widget')) return null;
	return nativePlugin('Widget');
}

let last = '';
/** Stand ablegen; ohne Änderung (bis auf den Zeitpunkt) kein Aufruf, iOS begrenzt das Neuzeichnen von Widgets. */
export async function pushWidget(input) {
	const p = await plugin();
	if (!p) return false;
	const payload = widgetPayload(input);
	const same = JSON.stringify({ ...payload, at: '' });
	if (same === last) return false;
	await p.set({ json: JSON.stringify(payload) });
	last = same;
	return true;
}

/** Abmelden und Kontowechsel: Das Widget zeigt danach nur noch „Valo öffnen“. */
export async function clearWidget() {
	last = '';
	const p = await plugin();
	if (!p) return;
	await p.clear();
}
