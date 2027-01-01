import { userField } from './userField.js';
import { realDay } from './dates.js';
import { dayKey } from './phase.js';
import { MEASURES, goalStartValue, bodyLog, deleteEntry, parseInput } from './body.js';
import { profileField } from './profile.js';

// Weitere Körperdaten am Konto (users.body_more, Konzept koerper-p4.md 3.2.2):
// { v: 1, defs: [{ key, label, unit, min, max, off? }], hide: [Standard-Schlüssel], log: [{ date, v: { key: Zahl } }],
//   goal?: { kg, start, from: 'YYYY-MM-DD', seen: [kg] } }.
// Eigenes Feld statt profile/body_log, weil ältere Clients unbekannte Schlüssel dort beim Speichern löschen.
// Eigene Messwerte (P4-3): `defs` in Anlagereihenfolge, nie gelöscht, nur ausgeblendet (`off`); `hide` blendet
// Standardwerte im Eintragen-Formular aus (nie das Gewicht); `log` ein Eintrag je Tag. Unbekannte Schlüssel (oben und
// je Messwert) reicht dieser Stand durch, damit er Daten eines neueren Clients nicht verliert. Ebenso „fremde“
// Messwerte (gültiger Schlüssel, aber Einheit, Name oder Bereich, die dieser Stand nicht kennt), ihre Tageswerte und
// unbekannte Schlüssel in `hide`: Sie bleiben unverändert stehen, nur Formular, Verlauf und CSV lassen sie aus
// (`ownDefs`). Sonst löschte dieser Stand beim nächsten Abgleich still, was ein neuerer angelegt hat.
// Das Zielgewicht selbst bleibt profile.goal_kg (eine Quelle); `goal.kg` merkt nur, zu welchem Ziel der Start gehört.

const DATE = { test: realDay };
const SEEN_MAX = 200;
const kgOf = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 30 && v <= 250 ? Math.round(v * 100) / 100 : null);
const cents = (v) => Math.round(v * 100);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function validGoal(g) {
	if (!g || typeof g !== 'object' || Array.isArray(g)) return null;
	const kg = kgOf(g.kg), start = kgOf(g.start);
	if (kg == null || start == null || typeof g.from !== 'string' || !DATE.test(g.from)) return null;
	const seen = [...new Set((Array.isArray(g.seen) ? g.seen : []).map(kgOf).filter((v) => v != null))].slice(0, SEEN_MAX);
	return { kg, start, from: g.from, seen };
}

// ---------- Eigene Messwerte (P4-3) ----------

/** Einheiten eigener Messwerte; '' = „ohne“. Kein „/min“ (M4: Ruhepuls gehört ins Körperprofil). */
export const MORE_UNITS = ['cm', 'mm', 'kg', '%', ''];
export const unitLabel = (u) => u || 'ohne';
/** (G) Erlaubter Bereich je Einheit (L-V16): beim Anlegen vorbelegt, änderbar. */
export const UNIT_RANGE = { cm: [10, 200], mm: [1, 2000], kg: [1, 300], '%': [1, 70], '': [0, 10000] };
export const rangeFor = (u) => UNIT_RANGE[u] ?? UNIT_RANGE[''];
/** (G) Höchstens 8 eigene Messwerte im Formular, 20 insgesamt (auch ausgeblendete). */
export const MORE_ACTIVE_MAX = 8;
export const MORE_DEFS_MAX = 20;
export const MORE_LABEL_MAX = 30;
/** Bereich von/bis eines eigenen Messwerts: Tippfehlerschutz, beide 0–10 000. */
export const MORE_RANGE_MAX = 10000;
/** Standardwerte, die sich ausblenden lassen: alle außer dem Gewicht (Entscheidung 6.9). */
export const HIDEABLE = MEASURES.filter((m) => m.key !== 'kg').map((m) => m.key);

const KEY = /^u[a-z0-9]{6}$/;
const chars = (s) => [...s].length;
const round1 = (v) => Math.round(v * 10) / 10;
const finite = (x) => typeof x === 'number' && Number.isFinite(x);
const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const byKey = (defs) => new Map(defs.map((d) => [d.key, d]));
const nameKey = (s) => String(s ?? '').trim().toLocaleLowerCase('de');

/** Messwert, den dieser Stand kennt und anzeigt: normalisiert, sonst null. */
function validDef(d) {
	if (!obj(d) || !KEY.test(d.key ?? '')) return null;
	const label = typeof d.label === 'string' ? d.label.trim() : '';
	if (!label || chars(label) > MORE_LABEL_MAX || !MORE_UNITS.includes(d.unit)) return null;
	if (!finite(d.min) || !finite(d.max) || d.min < 0 || d.max > MORE_RANGE_MAX || d.min >= d.max) return null;
	const out = { ...d, label };
	if (d.off === true) out.off = true;
	else delete out.off;
	return out;
}
/** Kennt dieser Stand den Messwert (sonst „fremd“ von einem neueren Client: aufheben, nicht anzeigen)? */
export const isOwnDef = (d) => validDef(d) != null;
/** Eigene Messwerte, die dieser Stand anzeigt und prüft; fremde bleiben nur gespeichert. */
export const ownDefs = (more) => more.defs.filter(isOwnDef);

/**
 * Definitionen je Schlüssel einmal (die erste), in Anlagereihenfolge: bekannte normalisiert, fremde (gültiger
 * Schlüssel, sonst Unbekanntes) unverändert; ohne gültigen Schlüssel entfällt ein Eintrag.
 */
export function validDefs(defs) {
	const seen = new Set();
	const out = [];
	for (const d of Array.isArray(defs) ? defs : []) {
		if (!obj(d) || !KEY.test(d.key ?? '') || seen.has(d.key)) continue;
		seen.add(d.key);
		out.push(validDef(d) ?? d);
	}
	return out;
}

/** Zahl aus Eingabe („38,5“) im Bereich des Messwerts, auf 0,1 gerundet; sonst null. */
export function moreValue(def, v) {
	if (!def) return null;
	const x = parseInput(v);
	if (!Number.isFinite(x)) return null;
	const r = round1(x);
	return r >= def.min && r <= def.max ? r : null;
}

/**
 * Einträge je Tag (der letzte gewinnt). Werte bekannter Messwerte nur als Zahl im Bereich, auf 0,1 gerundet; Werte
 * fremder oder unbekannter Schlüssel bleiben unverändert (ein neuerer Client prüft sie). Ein Tag ohne Wert entfällt.
 */
export function validMoreLog(log, defs) {
	const known = byKey(defs.filter(isOwnDef));
	const byDay = new Map();
	for (const e of Array.isArray(log) ? log : []) {
		if (!obj(e) || !DATE.test(e.date ?? '') || !obj(e.v)) continue;
		const v = {};
		for (const [k, x] of Object.entries(e.v)) {
			if (!known.has(k)) { if (x != null) v[k] = x; continue; }
			const n = typeof x === 'number' ? moreValue(known.get(k), x) : null;
			if (n != null) v[k] = n;
		}
		if (Object.keys(v).length) byDay.set(e.date, { date: e.date, v });
		else byDay.delete(e.date);
	}
	return [...byDay.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

// Ausgeblendete Standardwerte: Texte außer dem Gewicht; unbekannte (Standardwert eines neueren Clients) bleiben stehen.
const validHide = (h) => [...new Set((Array.isArray(h) ? h : []).filter((k) => typeof k === 'string' && k && k !== 'kg'))];

export function validMore(v) {
	const o = obj(v) ? v : {};
	const defs = validDefs(o.defs);
	const out = { ...o, v: 1, defs, hide: validHide(o.hide), log: validMoreLog(o.log, defs) };
	const goal = validGoal(o.goal);
	if (goal) out.goal = goal; else delete out.goal;
	return out;
}

const sameGoal = (a, b) => cents(a.kg) === cents(b.kg) && cents(a.start) === cents(b.start) && a.from === b.from;

/**
 * Zusammenführen (3-Wege): Was hier seit dem letzten Abgleich geändert wurde, gilt wie hier, alles andere wie am Server.
 * `log` je Tag und Messwert (wie `mergeLog`), `defs` je Schlüssel (hier Neues oder Geändertes gilt, nichts wird gelöscht),
 * `hide`, `goal` und unbekannte Schlüssel als Ganzes. Haben zwei Geräte zum selben Start Zwischenziele gesehen, zählen
 * beide (kein zweiter Hinweis).
 */
export function mergeMore(base, local, server) {
	const out = { ...server };
	for (const k of new Set([...Object.keys(base), ...Object.keys(local)])) {
		if (k === 'defs' || k === 'log' || same(base[k], local[k])) continue;
		if (local[k] === undefined) delete out[k]; else out[k] = local[k];
	}
	if (out.goal && server.goal && out.goal !== server.goal && sameGoal(out.goal, server.goal)) {
		out.goal = { ...out.goal, seen: [...new Set([...out.goal.seen, ...server.goal.seen])].slice(0, SEEN_MAX) };
	}
	const bd = byKey(base.defs || []);
	const defs = [...(server.defs || [])];
	for (const d of local.defs || []) {
		if (same(bd.get(d.key), d)) continue;
		const i = defs.findIndex((x) => x.key === d.key);
		if (i >= 0) defs[i] = d; else defs.push(d);
	}
	out.defs = defs;
	const day = (log) => new Map((log || []).map((e) => [e.date, e.v]));
	const b = day(base.log), l = day(local.log), days = day(server.log);
	for (const d of new Set([...b.keys(), ...l.keys()])) {
		const bv = b.get(d) || {}, lv = l.get(d) || {};
		const next = { ...(days.get(d) || {}) };
		for (const k of new Set([...Object.keys(bv), ...Object.keys(lv)])) {
			if (bv[k] === lv[k]) continue;
			if (lv[k] == null) delete next[k]; else next[k] = lv[k];
		}
		days.set(d, next);
	}
	out.log = [...days.entries()].map(([date, v]) => ({ date, v }));
	return out;
}

export const bodyMore = userField('body_more', { v: 1, defs: [], hide: [], log: [] }, validMore, { merge: mergeMore, secret: true });

/**
 * Welcher Start zum Zielgewicht `goalKg` gehört (rein): `undefined` = nichts zu tun, `null` = `goal` entfernen,
 * sonst der neue `goal`. Neu gesetzt wird, wenn kein Start da ist oder er zu einem anderen Ziel gehört (Ziel im
 * Sheet geändert, von einem älteren Client, einem anderen Gerät oder dem Onboarding; G). Ohne Gewicht wartet es.
 */
export function goalUpdate(goal, { goalKg, log, profileKg, now = new Date() }) {
	const kg = kgOf(goalKg);
	if (kg == null) return goal ? null : undefined;
	if (goal && cents(goal.kg) === cents(kg)) return undefined;
	const start = kgOf(goalStartValue(log, profileKg));
	if (start == null) return goal ? null : undefined;
	return { kg, start, from: dayKey(now), seen: [] };
}

function writeGoal(goal) {
	const next = { ...bodyMore.get() };
	if (goal) next.goal = goal; else delete next.goal;
	return bodyMore.set(next);
}

/** Start an das aktuelle Zielgewicht angleichen; gibt `true` zurück, wenn etwas geschrieben wurde. */
export function syncGoalStart(ctx) {
	// Automatisch: Ist eine der Quellen gesperrt (verschlüsselt, hier noch nicht entschlüsselt), fehlen Ziel bzw. Gewicht
	// nur scheinbar – nichts schreiben, sonst fiele der Start weg.
	if (bodyMore.locked() || profileField.locked() || bodyLog.locked()) return false;
	const next = goalUpdate(bodyMore.get().goal ?? null, ctx);
	if (next === undefined) return false;
	writeGoal(next);
	return true;
}

/** Erreichte Zwischenziele als gesehen merken (einmaliger Hinweis je Konto, nicht je Gerät). */
export function markSeen(kgs) {
	if (bodyMore.locked()) return;
	const goal = bodyMore.get().goal;
	if (!goal || !kgs.length) return;
	const seen = [...new Set([...goal.seen, ...kgs.map(kgOf).filter((v) => v != null)])];
	if (seen.length !== goal.seen.length) writeGoal({ ...goal, seen });
}

// ---------- Eigene Messwerte: Formular, Verlauf, CSV (rein) ----------

const std = (m) => ({ key: m.key, label: m.label, unit: m.unit, min: m.min, max: m.max, own: false });
const own = (d) => ({ key: d.key, label: d.label, unit: d.unit, min: d.min, max: d.max, own: true });

/** Felder im Eintragen-Formular unter dem Gewicht: sichtbare Standardwerte, dann aktive eigene in Anlagereihenfolge. */
export const formMeasures = (more) => [
	...MEASURES.filter((m) => m.key !== 'kg' && !more.hide.includes(m.key)).map(std),
	...ownDefs(more).filter((d) => !d.off).map(own)
];
/** Ausgeblendete Messwerte (Standard und eigene) für „Wieder zeigen“. */
export const hiddenMeasures = (more) => [
	...MEASURES.filter((m) => more.hide.includes(m.key)).map(std),
	...ownDefs(more).filter((d) => d.off).map(own)
];
/** Eigene Messwerte mit mindestens einem Wert (auch ausgeblendete), für Verlauf und Einträge. */
export const usedDefs = (more) => ownDefs(more).filter((d) => more.log.some((e) => e.v[d.key] != null)).map(own);
export const activeCount = (more) => ownDefs(more).filter((d) => !d.off).length;
/** Wert-Teil eines Tages nur mit Messwerten, die dieser Stand kennt (fremde bleiben gespeichert, ohne Anzeige). */
export function ownValues(more, v) {
	const out = {};
	for (const d of ownDefs(more)) if (v?.[d.key] != null) out[d.key] = v[d.key];
	return out;
}
/** Text eines Werts wie bei den Umfängen: „Wade 38 cm“, ohne Einheit „Gelenk 4“. */
export const unitSuffix = (unit) => (unit ? `\u00a0${unit}` : ''); // Zahl und Einheit ohne Umbruch (B20)
/** Name im Formular und im Verlauf: „Wade (cm)“, ohne Einheit nur der Name. */
export const fieldLabel = (m) => (m.unit ? `${m.label} (${m.unit})` : m.label);

/**
 * Neuen Messwert prüfen (Sheet „Neuer Messwert“). Ergebnis `{ errors }` (Feld → Text; leer = gültig) und `revive`:
 * Heißt ein ausgeblendeter Messwert (eigener oder Standard) so, holt „Hinzufügen“ ihn mit seinen Werten zurück (G),
 * Einheit und Bereich gelten dann nicht.
 */
export function checkDef(more, { label, unit, min, max }) {
	const errors = {};
	const name = String(label ?? '').trim();
	const n = nameKey(name);
	const hiddenStd = MEASURES.find((m) => nameKey(m.label) === n && more.hide.includes(m.key));
	const hiddenOwn = ownDefs(more).find((d) => d.off && nameKey(d.label) === n);
	const revive = hiddenStd ? { key: hiddenStd.key, own: false, label: hiddenStd.label } : hiddenOwn ? { key: hiddenOwn.key, own: true, label: hiddenOwn.label } : null;
	if (!name) errors.label = 'Bitte einen Namen eingeben.';
	else if (chars(name) > MORE_LABEL_MAX) errors.label = `Höchstens ${MORE_LABEL_MAX} Zeichen.`;
	else if (!revive && (MEASURES.some((m) => nameKey(m.label) === n) || more.defs.some((d) => nameKey(d.label) === n))) errors.label = `„${name}“ gibt es schon.`;
	if (revive) {
		if (revive.own && activeCount(more) >= MORE_ACTIVE_MAX) errors.label = `Höchstens ${MORE_ACTIVE_MAX} eigene Messwerte – erst einen ausblenden.`;
		return { errors, revive };
	}
	if (activeCount(more) >= MORE_ACTIVE_MAX) errors.label ||= `Höchstens ${MORE_ACTIVE_MAX} eigene Messwerte – erst einen ausblenden.`;
	else if (more.defs.length >= MORE_DEFS_MAX) errors.label ||= `Höchstens ${MORE_DEFS_MAX} eigene Messwerte, auch ausgeblendete.`;
	if (!MORE_UNITS.includes(unit)) errors.unit = 'Bitte eine Einheit wählen.';
	const num = (raw) => {
		const x = parseFloat(String(raw ?? '').trim().replace(',', '.'));
		return Number.isFinite(x) && x >= 0 && x <= MORE_RANGE_MAX ? round1(x) : null;
	};
	const lo = num(min), hi = num(max);
	const empty = (raw) => !String(raw ?? '').trim();
	const rangeErr = (raw) => (empty(raw) ? 'Bitte einen Wert eingeben (0–10\u00a0000).' : 'Bitte 0–10\u00a0000.');
	if (lo == null) errors.min = rangeErr(min);
	if (hi == null) errors.max = rangeErr(max);
	else if (lo != null && lo >= hi) errors.max = 'Muss größer sein als „Von“.';
	return { errors, revive: null, def: Object.keys(errors).length ? null : { label: name, unit, min: lo, max: hi } };
}

/** Zufälliger Schlüssel `u` + 6 Zeichen [a-z0-9], nicht schon vergeben. */
export function newDefKey(more, rand = () => crypto.getRandomValues(new Uint8Array(1))[0] / 256) {
	const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
	const taken = new Set(more.defs.map((d) => d.key));
	for (let i = 0; i < 50; i++) {
		const key = 'u' + Array.from({ length: 6 }, () => abc[Math.floor(rand() * abc.length) % abc.length]).join('');
		if (!taken.has(key)) return key;
	}
	// Rückfall ohne Zufall (höchstens 20 Messwerte): erster freie Schlüssel u00000a, u00000b, …
	for (let n = 0; ; n++) {
		const key = 'u' + n.toString(36).padStart(6, '0');
		if (!taken.has(key)) return key;
	}
}

/** Messwert anlegen bzw. ausgeblendeten zurückholen: `{ more, key, revived }` oder `{ errors }`. */
export function addDef(more, input, rand) {
	const { errors, revive, def } = checkDef(more, input);
	if (Object.keys(errors).length) return { errors };
	if (revive) return { more: showMeasure(more, revive.key), key: revive.key, revived: true };
	const key = newDefKey(more, rand);
	return { more: { ...more, defs: [...more.defs, { key, ...def }] }, key, revived: false };
}

/** Im Formular ausblenden: Standardwert über `hide`, eigener über `off` (Werte bleiben); das Gewicht nie. */
export function hideMeasure(more, key) {
	if (HIDEABLE.includes(key)) return more.hide.includes(key) ? more : { ...more, hide: [...more.hide, key] };
	return { ...more, defs: more.defs.map((d) => (d.key === key ? { ...d, off: true } : d)) };
}

/** Wieder zeigen; ein eigener nur, solange weniger als 8 aktiv sind (sonst unverändert). */
export function showMeasure(more, key) {
	if (HIDEABLE.includes(key)) return { ...more, hide: more.hide.filter((k) => k !== key) };
	const d = ownDefs(more).find((x) => x.key === key);
	if (!d?.off || activeCount(more) >= MORE_ACTIVE_MAX) return more;
	return { ...more, defs: more.defs.map((x) => (x.key === key ? (({ off, ...rest }) => rest)(x) : x)) };
}

const keyOf = (date) => (typeof date === 'string' ? date : dayKey(date));

/**
 * Werte eigener Messwerte eines Tages setzen (wie `withEntry`): leer ('' oder null) entfernt den Wert, fehlende Schlüssel
 * bleiben, ein ungültiger Wert ändert nichts (Ergebnis = `more`). Bleibt nichts übrig, entfällt der Tag.
 */
export function withMoreEntry(more, date, values) {
	const d = keyOf(date);
	if (!DATE.test(d)) return more;
	const defs = byKey(ownDefs(more));
	const next = { ...(more.log.find((e) => e.date === d)?.v || {}) };
	for (const [k, x] of Object.entries(values)) {
		if (!defs.has(k)) continue;
		if (x === '' || x == null) { delete next[k]; continue; }
		const n = moreValue(defs.get(k), x);
		if (n == null) return more;
		next[k] = n;
	}
	const log = more.log.filter((e) => e.date !== d);
	if (Object.keys(next).length) log.push({ date: d, v: next });
	return { ...more, log: log.sort((a, b) => (a.date < b.date ? -1 : 1)) };
}

export const withoutMoreEntry = (more, date) => ({ ...more, log: more.log.filter((e) => e.date !== keyOf(date)) });

/** [{ date, value }] eines eigenen Messwerts, alt → neu. */
export const moreSeries = (more, key) => more.log.filter((e) => e.v[key] != null).map((e) => ({ date: e.date, value: e.v[key] }));
export const moreLatest = (more, key) => moreSeries(more, key).at(-1) ?? null;

/**
 * Spalten der eigenen Messwerte im Körper-CSV, am Ende in Anlagereihenfolge: aktive und ausgeblendete mit Werten.
 * Kopf „Name (Einheit)“, ohne Einheit nur „Name“.
 */
export const moreCsvColumns = (more) =>
	ownDefs(more).filter((d) => !d.off || more.log.some((e) => e.v[d.key] != null)).map((d) => ({ key: d.key, head: fieldLabel(d) }));

// ---------- Am Konto speichern ----------

/** Eigene Werte eines Tages lokal zuerst speichern; gesperrt (verschlüsselt, nicht entsperrt) nichts. */
export function saveMoreEntry(date, values) {
	if (bodyMore.locked()) return bodyMore.get();
	return bodyMore.set(withMoreEntry(bodyMore.get(), date, values));
}

/** Messwerte ändern (anlegen, aus- und einblenden): `fn(more)` → neuer Stand. */
export function updateMore(fn) {
	if (bodyMore.locked()) return bodyMore.get();
	return bodyMore.set(fn(bodyMore.get()));
}

/**
 * Einen Tag ganz löschen: beide Felder, `body_log` und `body_more.log` (Risiko aus Konzept 7.1), auch Werte fremder
 * Messwerte des Tags. Ein Feld, das den Tag nicht hat oder gesperrt ist, bleibt unberührt (kein Upload ohne Änderung;
 * gesperrt bleiben dessen Werte bis zum Entsperren, die Oberfläche sagt es). Ergebnis `{ log, more }` = neuer Stand beider.
 */
export function deleteDay(date) {
	const d = keyOf(date);
	const inLog = !bodyLog.locked() && bodyLog.get().some((e) => e.date === d);
	const log = inLog ? deleteEntry(d) : bodyLog.get();
	const had = !bodyMore.locked() && bodyMore.get().log.some((e) => e.date === d);
	const more = had ? bodyMore.set(withoutMoreEntry(bodyMore.get(), d)) : bodyMore.get();
	return { log, more };
}
