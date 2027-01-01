// „Plan aktualisieren“, Teil Übernehmen (rein): Änderungen auf Routine und Wochenplan anwenden. Getrennt von
// planupdate.js (Vorschläge), weil Start zum Speichern nur diesen Teil braucht; sonst lüde der Erstaufruf die ganzen
// Planregeln mit (suggest.js, plancheck.js).
import { toForm, fromForm, validateRoutine, assignBlockIds, legacyId, linkNext, normalizeGroups, runs } from './routine.js';
import { routineFor, isOptional, dayEntries } from './schedule.js';
import { planEntry } from './notify.js';
import { isOwnRoutine } from './planentry.js';

const findBlock = (form, id) => form.blocks.find((b) => b.id === id) || null;
const formLegacyId = (b) => legacyId(b.type === 'cardio' ? { type: 'cardio', cardio: { role: b.role, zone2: b.zone2 } } : b);

function editState(form, e) {
	const b = findBlock(form, e.blockId);
	if (e.type === 'removeBlock') return b ? (b.type === e.blockType ? 'from' : 'stale') : 'to';
	if (!b) return 'stale';
	const same = (v, x) => String(v) === String(x);
	if (e.type === 'minutes') return same(b.minutes, e.to) ? 'to' : same(b.minutes, e.from) ? 'from' : 'stale';
	if (e.type === 'optional') return !!b.optional === !!e.to ? 'to' : !!b.optional === !!e.from ? 'from' : 'stale';
	if (e.type === 'add') return b.items.some((it) => it.id === e.item.id || it.exercise === e.item.exercise) ? 'to' : 'from';
	const i = b.items.findIndex((it) => it.id === e.itemId);
	if (e.type === 'remove') return i < 0 ? 'to' : b.items[i].exercise === e.from ? 'from' : 'stale';
	if (i < 0) return 'stale';
	const it = b.items[i];
	if (e.type === 'sets') return same(it.sets, e.to) ? 'to' : same(it.sets, e.from) ? 'from' : 'stale';
	// gewählte Pause aus der Einheit (L-E12)
	if (e.type === 'rest') return same(it.rest, e.to) ? 'to' : same(it.rest || 0, e.from) ? 'from' : 'stale';
	if (e.type === 'swap') return it.exercise === e.to ? 'to' : it.exercise === e.from ? 'from' : 'stale';
	if (e.type === 'link') {
		const n = b.items[i + 1];
		if (!n || n.id !== e.next) return 'stale';
		if (it.group && it.group === n.group) return 'to';
		const alone = (k) => runs(b.items).some((x) => x.length === 1 && x[0] === k);
		return alone(i) && alone(i + 1) ? 'from' : 'stale';
	}
	return 'stale';
}

function doEdit(form, e) {
	const b = findBlock(form, e.blockId);
	if (e.type === 'removeBlock') {
		const id = formLegacyId(b);
		if (id && form.blocks.some((x) => x !== b && formLegacyId(x) === id)) return false; // Alt-ID würde wandern
		form.blocks = form.blocks.filter((x) => x !== b);
		return true;
	}
	if (e.type === 'minutes') b.minutes = String(e.to);
	else if (e.type === 'optional') b.optional = !!e.to;
	else if (e.type === 'add') {
		// neue Übung als Einzelübung (eigene Pause), vor `before` oder am Ende; Item-ID aus dem Vorschlag (i<6>)
		const r = String(e.item.reps ?? '').split(/[–-]/).map((x) => x.trim());
		const it = { id: e.item.id, exercise: e.item.exercise, sets: String(e.item.sets), repsFrom: r[0] || '', repsTo: r[1] || '', rest: String(e.item.rest ?? 0), group: '', hold: '', side: false };
		const i = e.before ? b.items.findIndex((x) => x.id === e.before) : -1;
		b.items.splice(i < 0 ? b.items.length : i, 0, it);
		if (b.type === 'sets') b.items = normalizeGroups(b.items);
		// „je Seite“ wie im Planvorschlag (sideNote) im Hinweis des Blocks; nur wenn er dadurch gültig bleibt (≤ 300)
		const hint = String(b.hint || '').trim();
		if (e.note && !hint.includes(e.note) && `${hint} ${e.note}`.trim().length <= 300) b.hint = `${hint} ${e.note}`.trim();
	}
	else {
		const i = b.items.findIndex((it) => it.id === e.itemId);
		const it = b.items[i];
		if (e.type === 'sets') it.sets = String(e.to);
		else if (e.type === 'rest') it.rest = String(e.to);
		else if (e.type === 'swap') {
			it.exercise = e.to;
			if (e.reps) Object.assign(it, { repsFrom: e.reps.from, repsTo: e.reps.to });
		} else if (e.type === 'link') b.items = linkNext(b.items, i);
		else if (e.type === 'remove') {
			// Pause am Ende eines Supersatzes geht auf das neue letzte Item über (Pausen nie ändern)
			const prev = b.items[i - 1];
			if (b.type === 'sets' && it.group && prev?.group === it.group && b.items[i + 1]?.group !== it.group) prev.rest = it.rest;
			b.items = b.items.filter((x) => x !== it);
			if (b.type === 'sets') b.items = normalizeGroups(b.items);
		}
	}
	return true;
}

/**
 * Änderungen einer Routine übernehmen (rein, idempotent), auf dem Formular wie im Editor: toForm → Edits →
 * validateRoutine → fromForm → assignBlockIds. Jede Änderung prüft ihren Ausgangswert: schon übernommen = noop,
 * abweichend = stale (veraltet), nichts wird überschrieben. Item-IDs bleiben; ein Block wird nur entfernt, wenn
 * keine Alt-ID wandert (sonst rejected).
 * → { ok, routine: { ...routine, name, kind, blocks, format: 2 }, form, applied, noop, stale, rejected, errors }
 */
export function applyChanges(routine, changes, exercises = []) {
	const form = toForm(routine);
	const applied = [];
	const noop = [];
	const stale = [];
	const rejected = [];
	for (const ch of changes.filter((x) => x.routineId === routine.id && x.edits?.length)) {
		const states = ch.edits.map((e) => editState(form, e));
		if (states.every((s) => s === 'to')) noop.push(ch.key);
		else if (states.includes('stale')) stale.push(ch.key);
		else {
			const snapshot = JSON.stringify(form);
			const ok = ch.edits.every((e, i) => states[i] === 'to' || doEdit(form, e));
			if (ok) applied.push(ch.key);
			else {
				Object.assign(form, JSON.parse(snapshot));
				rejected.push(ch.key);
			}
		}
	}
	const errors = validateRoutine(form, exercises);
	const data = fromForm(form, exercises);
	const blocks = assignBlockIds(data.blocks);
	blocks.forEach((b, i) => { if (b.id !== data.blocks[i].id) errors[`blocks.${i}.id`] = 'Block-ID würde wandern'; });
	return { ok: !Object.keys(errors).length, routine: { ...routine, name: data.name, kind: data.kind, blocks, format: 2 }, form, applied, noop, stale, rejected, errors };
}

/**
 * Wochenplan-Änderungen übernehmen (rein, idempotent): `dayOptional` (Bonus ↔ Soll), `dayMove` (anderer Tag, nur auf
 * einen freien). Einträge nur über planEntry (routine String, optional Bool). → { plan, applied, noop, stale }
 */
export function applyPlanChanges(plan, changes, list = []) {
	let next = [...(plan || [])];
	const applied = [];
	const noop = [];
	const stale = [];
	const own = (day, rid) => dayEntries(next, day).filter((e) => routineFor(e, list)?.id === rid);
	for (const ch of changes.filter((x) => x.edits?.some((e) => e.type === 'dayOptional' || e.type === 'dayMove'))) {
		const states = ch.edits.map((e) => {
			if (e.type === 'dayOptional') {
				const [entry] = own(e.day, e.routine);
				if (!entry) return 'stale';
				return isOptional(entry) === !!e.to ? 'to' : isOptional(entry) === !!e.from ? 'from' : 'stale';
			}
			if (e.type === 'dayMove') {
				if (own(e.toDay, e.routine).length && !own(e.fromDay, e.routine).length) return 'to';
				return own(e.fromDay, e.routine).length && !dayEntries(next, e.toDay).length ? 'from' : 'stale';
			}
			return 'stale';
		});
		if (states.every((s) => s === 'to')) { noop.push(ch.key); continue; }
		if (states.includes('stale')) { stale.push(ch.key); continue; }
		ch.edits.forEach((e, i) => {
			if (states[i] === 'to') return;
			const r = list.find((x) => x.id === e.routine);
			if (e.type === 'dayOptional') {
				const [entry] = own(e.day, e.routine);
				next = next.map((x) => (x === entry ? { ...planEntry(e.day, entry.time, r, !!e.to), ...(entry.once ? { once: entry.once } : {}), ...(entry.ahead ? { ahead: entry.ahead } : {}) } : x));
			} else {
				const [entry] = own(e.fromDay, e.routine);
				// Geplantes für kommende Wochen mitnehmen: Auslassen und Zeitbudget bleiben, verschobene Tage, Uhrzeiten und `once`
				// gehören zum alten Tag und entfallen (LOG2-10)
				const ahead = (Array.isArray(entry.ahead) ? entry.ahead : []).map(({ day: _d, time: _t, ...a }) => a).filter((a) => a.skip || a.budget);
				next = [...next.filter((x) => x !== entry), { ...planEntry(e.toDay, e.time, r, isOptional(entry)), ...(ahead.length ? { ahead } : {}) }];
			}
		});
		applied.push(ch.key);
	}
	return { plan: next, applied, noop, stale };
}

/**
 * Gilt ein `upd:`-Schlüssel noch (für pruneUpd)? Wochen-Schlüssel immer; Routinen-Schlüssel nur, solange die Routine
 * aktiv ist und das Item bzw. der Block (dritter Teil) noch existiert.
 */
export function validUpdKey(key, list = []) {
	const [, rid, id] = String(key).split(':');
	if (rid === 'w') return true;
	const r = list.find((x) => x.id === rid && isOwnRoutine(x));
	if (!r) return false;
	if (!id) return true;
	return r.blocks.some((b) => b.id === id || (b.items || []).some((it) => it.id === id));
}

/**
 * Nach dem Übernehmen zu merken (tips.seen, „ok“ 8 Wochen): übernommene Varianten (S18) sperren weitere je Routine;
 * Zeilen mit `rest` (S4 kürzen bei Soll 2, S18 +1 Satz) ruhen selbst, damit nicht gleich die nächste Stufe folgt –
 * auch wenn die Einheiten vor der Änderung keine Spur (rv) haben und die Änderung deshalb nicht erkennbar ist.
 */
export const appliedMarks = (changes) => [...new Set(changes.flatMap((x) => [
	...(x.variant && x.routineId ? [`S18v:${x.routineId}`] : []),
	...(x.rest ? [x.key] : [])
]))];
