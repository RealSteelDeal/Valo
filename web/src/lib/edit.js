import { pb } from './pb.js';
import { cardioDetails } from './cardio.js';

const DETAILS = ['speed_kmh', 'incline_pct', 'watts', 'avg_hr'];

// Nachträgliches Bearbeiten einer Einheit. Das Formularmodell ist für Server-Einheiten
// und wartende Outbox-Einträge gleich; gespeichert wird per Batch (eine Transaktion)
// bzw. direkt im Outbox-Eintrag.

/** Grenzen fürs Speichern, auch in der laufenden Einheit verwendet. */
export const LIMIT = { kg: 1000, reps: 200, minutes: 600 };
export const validKg = (kg) => kg >= 0 && kg <= LIMIT.kg;
export const validReps = (reps) => Number.isInteger(reps) && reps >= 0 && reps <= LIMIT.reps;

export const num = (v) => {
	const n = parseFloat(String(v ?? '').replace(',', '.'));
	return Number.isFinite(n) ? n : NaN;
};

const pad = (n) => String(n).padStart(2, '0');
/** ISO/PocketBase-Datum → Wert für <input type="datetime-local"> in Ortszeit. */
export function toLocalInput(iso) {
	const d = new Date(String(iso).replace(' ', 'T'));
	if (Number.isNaN(d.getTime())) return '';
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (v) => new Date(v).toISOString();

/** Reihenfolge der Übungen wie in der Vorlage, sonst alphabetisch. */
function exerciseOrder(tpl, exercises) {
	const keys = (tpl?.blocks || []).flatMap((b) => b.items.map((i) => i.exercise));
	return (a, b) => {
		const ia = keys.indexOf(a.key);
		const ib = keys.indexOf(b.key);
		if (ia !== ib) return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
		return a.name.localeCompare(b.name, 'de');
	};
}

function groupSets(sets, exercises, tpl) {
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	const groups = {};
	for (const s of [...sets].sort((a, b) => a.set_no - b.set_no)) {
		if (!groups[s.key]) groups[s.key] = { key: s.key, name: byKey[s.key]?.name || s.key, sets: [] };
		groups[s.key].sets.push({ id: s.id || null, kg: String(s.kg ?? ''), reps: String(s.reps ?? '') });
	}
	return Object.values(groups).sort(exerciseOrder(tpl, exercises));
}

// Ablauf der Einheit: erst Aufwärmen, dann Zone 2.
const sortCardio = (list) => [...list].sort((a, b) => (a.phase === 'aufwaermen' ? 0 : 1) - (b.phase === 'aufwaermen' ? 0 : 1));

/** Server-Einheit (Datensätze von PocketBase) → Formular. */
export function serverToForm({ session, sets, cardio }, catalog) {
	const exKey = Object.fromEntries(catalog.exercises.map((e) => [e.id, e.key]));
	const tpl = catalog.templates.find((t) => t.id === session.template) || catalog.templates.find((t) => t.kind === session.kind);
	return {
		kind: session.kind,
		tplName: tpl?.name || (session.kind === 'kraft' ? 'Krafttag' : 'Ausdauertag'),
		phases: tpl?.phases || [],
		started: toLocalInput(session.started),
		duration_min: String(session.duration_min ?? 0),
		phase: session.phase || '',
		shoulder: Number(session.shoulder) || 0,
		rpe: Number(session.rpe) || 0,
		note: session.note || '',
		exercises: groupSets(sets.filter((s) => exKey[s.exercise]).map((s) => ({ ...s, key: exKey[s.exercise] })), catalog.exercises, tpl),
		cardio: sortCardio(cardio.map((c) => ({ id: c.id, phase: c.phase || 'ausdauer', device: c.device || '', minutes: String(c.minutes ?? ''), speed_kmh: c.speed_kmh ? String(c.speed_kmh) : '', incline_pct: c.incline_pct ? String(c.incline_pct) : '', watts: c.watts ? String(c.watts) : '', avg_hr: c.avg_hr ? String(c.avg_hr) : '' })))
	};
}

/** Wartender Outbox-Eintrag → Formular. */
export function pendingToForm(entry, catalog) {
	const tpl = catalog.templates.find((t) => t.key === entry.tplKey);
	const s = entry.session;
	return {
		kind: s.kind,
		tplName: tpl?.name || entry.tplKey,
		phases: tpl?.phases || [],
		started: toLocalInput(s.started),
		duration_min: String(s.duration_min ?? 0),
		phase: s.phase || '',
		shoulder: Number(s.shoulder) || 0,
		rpe: Number(s.rpe) || 0,
		note: s.note || '',
		exercises: groupSets(entry.sets, catalog.exercises, tpl),
		cardio: sortCardio(entry.cardio.map((c) => ({ id: null, phase: c.phase, device: c.device || '', minutes: String(c.minutes ?? ''), speed_kmh: c.speed_kmh ? String(c.speed_kmh) : '', incline_pct: c.incline_pct ? String(c.incline_pct) : '', watts: c.watts ? String(c.watts) : '', avg_hr: c.avg_hr ? String(c.avg_hr) : '' })))
	};
}

/** Fehlertexte je Feld; leer = speicherbar. */
export function validate(form, now = Date.now()) {
	const err = {};
	const started = new Date(form.started).getTime();
	if (!form.started || Number.isNaN(started)) err.started = 'Datum und Uhrzeit fehlen.';
	else if (started > now + 60 * 60 * 1000) err.started = 'Liegt in der Zukunft.';
	const dur = num(form.duration_min);
	if (!Number.isInteger(dur) || dur < 0 || dur > LIMIT.minutes) err.duration_min = `Ganze Minuten zwischen 0 und ${LIMIT.minutes}.`;
	form.exercises.forEach((ex, i) =>
		ex.sets.forEach((s, j) => {
			const kg = num(s.kg);
			const reps = num(s.reps);
			if (!validKg(kg)) err[`kg.${i}.${j}`] = 'kg ungültig';
			if (!validReps(reps)) err[`reps.${i}.${j}`] = 'Wdh ungültig';
		})
	);
	form.cardio.forEach((c, i) => {
		const m = num(c.minutes);
		if (!(m > 0 && m <= LIMIT.minutes)) err[`minutes.${i}`] = 'Minuten ungültig';
	});
	return err;
}

const setsOf = (form) => form.exercises.flatMap((ex) => ex.sets.map((s, i) => ({ id: s.id, key: ex.key, set_no: i + 1, kg: num(s.kg), reps: num(s.reps) })));
export const volumeOf = (form) => Math.round(setsOf(form).reduce((a, s) => a + s.kg * s.reps, 0));

function sessionFields(form) {
	const started = fromLocalInput(form.started);
	const duration = num(form.duration_min);
	return {
		started,
		ended: new Date(new Date(started).getTime() + duration * 60000).toISOString(),
		duration_min: duration,
		phase: form.phase,
		shoulder: Math.round(form.shoulder),
		rpe: Number(form.rpe) || 0,
		note: String(form.note).slice(0, 1000),
		volume_kg: volumeOf(form)
	};
}

/**
 * Änderungen einer Server-Einheit als Liste für den Batch: Einheit, gelöschte,
 * geänderte und neue Sätze bzw. Cardio-Einträge. Unveränderte Einträge fehlen.
 */
export function buildChanges(sessionId, original, form, exIdByKey) {
	const ops = [];
	const before = sessionFields(original);
	const after = sessionFields(form);
	const patch = {};
	for (const k of Object.keys(after)) if (after[k] !== before[k]) patch[k] = after[k];
	if (patch.started === undefined && patch.duration_min === undefined) delete patch.ended;
	if (Object.keys(patch).length) ops.push({ col: 'sessions', op: 'update', id: sessionId, data: patch });

	const oldSets = Object.fromEntries(setsOf(original).map((s) => [s.id, s]));
	const newSets = setsOf(form);
	const keep = new Set(newSets.filter((s) => s.id).map((s) => s.id));
	for (const id of Object.keys(oldSets)) if (!keep.has(id)) ops.push({ col: 'set_logs', op: 'delete', id });
	for (const s of newSets) {
		const data = { set_no: s.set_no, kg: s.kg, reps: s.reps };
		if (!s.id) ops.push({ col: 'set_logs', op: 'create', data: { session: sessionId, exercise: exIdByKey[s.key], ...data } });
		else {
			const o = oldSets[s.id];
			if (o.set_no !== s.set_no || o.kg !== s.kg || o.reps !== s.reps) ops.push({ col: 'set_logs', op: 'update', id: s.id, data });
		}
	}

	const oldCardio = Object.fromEntries(original.cardio.map((c) => [c.id, c]));
	const keepC = new Set(form.cardio.filter((c) => c.id).map((c) => c.id));
	for (const id of Object.keys(oldCardio)) if (!keepC.has(id)) ops.push({ col: 'cardio_logs', op: 'delete', id });
	for (const c of form.cardio) {
		const details = cardioDetails(c.device, c);
		if (!c.id) {
			ops.push({ col: 'cardio_logs', op: 'create', data: { session: sessionId, phase: c.phase, device: c.device, minutes: num(c.minutes), ...details } });
			continue;
		}
		// Nicht mehr passende oder geleerte Angaben werden auf 0 (= keine Angabe) gesetzt.
		const data = { phase: c.phase, device: c.device, minutes: num(c.minutes) };
		for (const f of DETAILS) data[f] = details[f] ?? 0;
		const o = oldCardio[c.id];
		const before = { phase: o.phase, device: o.device, minutes: num(o.minutes) };
		const od = cardioDetails(o.device, o);
		for (const f of DETAILS) before[f] = od[f] ?? 0;
		if (DETAILS.concat(['phase', 'device', 'minutes']).some((k) => before[k] !== data[k])) ops.push({ col: 'cardio_logs', op: 'update', id: c.id, data });
	}
	return ops;
}

/** Alle Änderungen in einer Transaktion: ganz oder gar nicht. */
export async function saveServer(ops) {
	if (!ops.length) return;
	const batch = pb.createBatch();
	for (const o of ops) {
		const c = batch.collection(o.col);
		if (o.op === 'update') c.update(o.id, o.data);
		else if (o.op === 'create') c.create(o.data);
		else c.delete(o.id);
	}
	await batch.send();
}

/** Formular in einen wartenden Outbox-Eintrag zurückschreiben. */
export function applyToPending(entry, form) {
	const f = sessionFields(form);
	return {
		...entry,
		session: { ...entry.session, ...f },
		sets: setsOf(form).map(({ key, set_no, kg, reps }) => ({ key, set_no, kg, reps })),
		cardio: form.cardio.map((c) => ({ phase: c.phase, device: c.device, minutes: num(c.minutes), ...cardioDetails(c.device, c) }))
	};
}
