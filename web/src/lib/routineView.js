import { approxMin } from './format.js';
// Anzeige im Routinen-Editor (L-S18, Paket C3): Kopf (Dauer, Sätze) und Blockliste zeigen nur gültige Werte. Ein
// ungültiges Feld (z. B. 9999 Sätze) bleibt rot am Feld; die Zusammenfassung nimmt dafür den letzten gültigen Wert
// derselben Zeile. Gibt es keinen (neue Zeile), bleibt der Wert stehen – das Feld zeigt den Fehler.

const FIELD = /^blocks\.(\d+)\.(?:items\.(\d+)\.)?(\w+)$/;
// Felder, die keine Zahl der Zusammenfassung sind oder die Struktur betreffen
const KEEP = new Set(['name', 'hint', 'items', 'type', 'exercise', 'role', 'activity']);

/** Felder mit Fehler unterhalb der Blöcke (Name der Routine und „mindestens ein Block“ zählen nicht). */
export const fieldErrors = (errs = {}) => Object.keys(errs).filter((k) => FIELD.test(k));

/**
 * Formular für die Anzeige: ungültige Felder mit dem Wert aus `good` (letzter fehlerfreier Stand) ersetzen.
 * Blöcke werden per `id`, Zeilen per `id` (sonst Position mit gleicher Übung) zugeordnet. Rein, `form` bleibt.
 */
export function validView(form, errs = {}, good = null) {
	const keys = fieldErrors(errs);
	if (!form || !keys.length || !good) return form;
	const blocks = form.blocks.map((b) => ({ ...b, items: (b.items || []).map((it) => ({ ...it })) }));
	for (const k of keys) {
		const [, bi, ii, f] = k.match(FIELD);
		if (KEEP.has(f)) continue;
		const b = blocks[bi];
		const gb = b && good.blocks?.find((x) => x.id === b.id);
		if (!gb) continue;
		if (ii == null) {
			if (f in gb) b[f] = gb[f];
			continue;
		}
		const it = b.items[ii];
		if (!it) continue;
		const git = gb.items?.find((x) => x.id && x.id === it.id) || (gb.items?.[ii]?.exercise === it.exercise ? gb.items[ii] : null);
		if (git && f in git) it[f] = git[f];
	}
	return { ...form, blocks };
}

/** Kopfzeile: Art, Dauer und Sätze nur mit Inhalt (leere Routine: nur die Art, keine „ca. 0 min“). */
export function headText(kind, stats) {
	const parts = [kind === 'ausdauer' ? 'Ausdauer' : 'Kraft'];
	if (stats?.blocks && stats.minutes > 0) parts.push(`ca. ${approxMin(stats.minutes)}\u00a0min`);
	if (stats?.blocks && stats.sets > 0) parts.push(`${stats.sets} Sätze`);
	return parts.join(' · ');
}

const setsOf = (it) => {
	const n = Number(String(it?.sets ?? '').trim());
	return Number.isInteger(n) && n >= 1 && n <= 10 ? n : 0;
};

/**
 * Supersatz mit ungleicher Satzzahl (L-S17): für die Zeile `ii` die anderen Übungen ihrer Gruppe mit abweichender
 * Satzzahl und die Zielzahl (größte gültige Satzzahl der Gruppe; die dritte Runde bliebe sonst halb). null = passt.
 */
export function groupMismatch(items, ii) {
	const g = items?.[ii]?.group;
	if (!g) return null;
	const members = items.map((it, i) => ({ it, i })).filter((x) => x.it.group === g);
	const target = Math.max(0, ...members.map((x) => setsOf(x.it)));
	if (!target || members.length < 2) return null;
	const others = members.filter((x) => x.i !== ii && setsOf(x.it) !== setsOf(items[ii]));
	if (!others.length && members.every((x) => setsOf(x.it) === target)) return null;
	return { target, others: others.map((x) => ({ ii: x.i, sets: setsOf(x.it) || x.it.sets, exercise: x.it.exercise })) };
}

/** Alle Übungen der Gruppe von `ii` auf `target` Sätze setzen (rein). */
export function alignGroupSets(items, ii, target) {
	const g = items[ii]?.group;
	return items.map((it) => (g && it.group === g ? { ...it, sets: String(target) } : it));
}
