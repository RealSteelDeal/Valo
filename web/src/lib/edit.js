import { numDe } from './num.js';
import { pb } from './pb.js';
import { cardioDetails, DETAIL_FIELDS, detailsText, activityLabel } from './cardio.js';
import { trackingOf, formatSet } from './exercises.js';
import { loadRefOf, volumeFactor, setsVolume } from './loadRef.js';
import { SET_TYPES, countsToVolume, normalizeSet, isWork, isWarmup, isDrop, effortText } from './sets.js';
import { unit } from './format.js';
import { partPrefill, phaseOf, roleOf as itemRole, prefillDevice } from './sections.js';
import { recordsAt } from './records.js';
import { shoulderOf } from './stats.js';
import { dayKey, serverDate } from './dates.js';

const DETAILS = DETAIL_FIELDS;

// Nachträgliches Bearbeiten einer Einheit. Das Formularmodell ist für Server-Einheiten
// und wartende Outbox-Einträge gleich; gespeichert wird per Batch (eine Transaktion)
// bzw. direkt im Outbox-Eintrag.

/** Grenzen fürs Speichern, auch in der laufenden Einheit verwendet. */
export const LIMIT = { kg: 1000, reps: 200, minutes: 600, seconds: 3600 };
export const validKg = (kg) => kg >= 0 && kg <= LIMIT.kg;
export const validReps = (reps) => Number.isInteger(reps) && reps >= 0 && reps <= LIMIT.reps;
export const validSeconds = (sec) => Number.isInteger(sec) && sec >= 1 && sec <= LIMIT.seconds;

/**
 * Art eines Cardio-Eintrags ↔ (role, phase). Seit 7. 12. 2026 zählt jede Cardio-Minute zur Ausdauer: sichtbar sind nur
 * Aufwärmen | Ausdauer | Cool-down. `phase` bleibt für alte Clients („ausdauer“ beim Hauptteil); ein alter Hauptteil
 * mit `phase` „aufwaermen“ (früher „Cardio“) zeigt „Ausdauer“ und bleibt unverändert, bis eine andere Art gewählt wird.
 */
export const CARDIO_TYPES = [
	{ key: 'warm', label: 'Aufwärmen', role: 'warm', phase: 'aufwaermen' },
	{ key: 'zone2', label: 'Ausdauer', role: 'main', phase: 'ausdauer' },
	{ key: 'cool', label: 'Cool-down', role: 'cool', phase: 'aufwaermen' }
];
// Altzeilen ohne Rolle: Aufwärmen → warm, `ausdauer` → main.
const roleOf = (c) => (['warm', 'main', 'cool'].includes(c?.role) ? c.role : c?.phase === 'aufwaermen' ? 'warm' : 'main');
/** Segment-Wert eines Eintrags nach seiner Rolle (`phase` entscheidet nichts mehr). */
export const cardioType = (c) => (CARDIO_TYPES.find((t) => t.role === roleOf(c)) || CARDIO_TYPES[1]).key;
export function setCardioType(c, key) {
	const t = CARDIO_TYPES.find((x) => x.key === key);
	if (t) { c.role = t.role; c.phase = t.phase; }
}
const ROLE_ORDER = { warm: 0, main: 1, cool: 2 };

export const num = (v) => {
	const n = parseFloat(String(v ?? '').replace(',', '.'));
	return Number.isFinite(n) ? n : NaN;
};

/** Zahl → Feldwert mit Komma wie die übrigen Eingaben („62,5“), höchstens 2 Nachkommastellen, ohne Tausenderpunkt. */
export const numIn = (v) => {
	const n = Number(v);
	if (v === '' || v == null || !Number.isFinite(n)) return v == null ? '' : String(v);
	return numDe(n);
};

const pad = (n) => String(n).padStart(2, '0');
/** ISO/PocketBase-Datum → Wert für <input type="datetime-local"> in Ortszeit. */
export function toLocalInput(iso) {
	const d = serverDate(iso);
	if (Number.isNaN(d.getTime())) return '';
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (v) => new Date(v).toISOString();

/** Reihenfolge der Übungen wie in der Vorlage, sonst alphabetisch. */
function exerciseOrder(tpl, _exercises) {
	const keys = (tpl?.blocks || []).flatMap((b) => b.items.map((i) => i.exercise));
	return (a, b) => {
		const ia = keys.indexOf(a.key);
		const ib = keys.indexOf(b.key);
		if (ia !== ib) return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
		return a.name.localeCompare(b.name, 'de');
	};
}

/** Eine Übung im Formular mit ihrer Erfassungsart (Gewicht × Wdh, Gegengewicht, Eigengewicht, Zeit). */
export const formExercise = (ex, key = ex?.key) => ({ key, name: ex?.name || key, tracking: trackingOf(ex), ref: loadRefOf(ex), sets: [] });
export const emptySet = (tracking, prev = null) => ({ id: null, kg: prev?.kg ?? (tracking === 'bodyweight' || tracking === 'time' ? '0' : ''), reps: prev?.reps ?? (tracking === 'time' ? '0' : ''), seconds: prev?.seconds ?? '', type: '', failure: false, rpe: 0 });

/**
 * Erfassungsart, mit der die Sätze gespeichert wurden. Eine eigene Übung lässt sich später umstellen
 * (z. B. Wdh → Zeit); bearbeitet wird nach den gespeicherten Werten, sonst gingen Wdh, Sekunden oder kg
 * beim Speichern verloren bzw. die alten Sätze wären ungültig.
 */
export function recordedTracking(tracking, sets) {
	if (!sets.length) return tracking;
	const any = (f) => sets.some((s) => Number(s[f]) > 0);
	if (tracking === 'time') return any('seconds') || !any('reps') ? 'time' : any('kg') ? 'weight_reps' : 'bodyweight';
	if (any('seconds') && !any('reps')) return 'time';
	if (tracking === 'bodyweight' && any('kg')) return 'weight_reps';
	return tracking;
}

function groupSets(sets, exercises, tpl) {
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	const groups = {};
	const raw = {};
	for (const s of [...sets].sort((a, b) => a.set_no - b.set_no)) {
		if (!groups[s.key]) {
			groups[s.key] = formExercise(byKey[s.key], s.key);
			raw[s.key] = [];
		}
		raw[s.key].push(s);
		const { type, failure, rpe } = normalizeSet(s);
		const row = { id: s.id || null, kg: numIn(s.kg ?? ''), reps: String(s.reps ?? ''), seconds: Number(s.seconds) > 0 ? String(s.seconds) : '', type, failure, rpe };
		// „Bitte prüfen“ (auffälliger Satz ohne „Stimmt“) reist mit, solange die Werte dieselben bleiben (SYNC-08)
		if (s.unsure) row.unsure = { kg: row.kg, reps: row.reps, seconds: row.seconds };
		groups[s.key].sets.push(row);
	}
	for (const g of Object.values(groups)) g.tracking = recordedTracking(g.tracking, raw[g.key]);
	return Object.values(groups).sort(exerciseOrder(tpl, exercises));
}

// Ablauf der Einheit: Aufwärmen, Hauptteil, Cool-down.
const sortCardio = (list) => [...list].sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
// Ganze Zahlen (Watt, Stufe, Schritte …) ohne Komma, km/h, Steigung und Distanz mit Komma vorbelegt
const detailIn = (c) => Object.fromEntries(DETAILS.map((f) => [f, Number(c[f]) > 0 ? numIn(c[f]) : '']));
const cardioForm = (c, id) => ({ id, phase: c.phase || 'ausdauer', role: roleOf(c), device: c.device || '', minutes: String(c.minutes ?? ''), ...detailIn(c) });
const fallbackName = (kind) => (kind === 'kraft' ? 'Kraft' : 'Ausdauer');

/** Server-Einheit (Datensätze von PocketBase) → Formular. Die Vorlage wird auch archiviert gefunden. */
export function serverToForm({ session, sets, cardio }, catalog) {
	const exKey = Object.fromEntries(catalog.exercises.map((e) => [e.id, e.key]));
	const tpl = catalog.templates.find((t) => t.id === session.template) || catalog.templates.find((t) => t.kind === session.kind);
	return {
		kind: session.kind,
		tplName: session.title || catalog.templates.find((t) => t.id === session.template)?.name || fallbackName(session.kind),
		started: toLocalInput(session.started),
		duration_min: String(session.duration_min ?? 0),
		phase: session.phase || '',
		shoulder: shoulderOf(session),
		rpe: Number(session.rpe) || 0,
		note: session.note || '',
		prepDone: Array.isArray(session.prep_done) ? session.prep_done : null,
		exercises: groupSets(sets.filter((s) => exKey[s.exercise]).map((s) => ({ ...s, key: exKey[s.exercise] })), catalog.exercises, tpl),
		cardio: sortCardio(cardio.map((c) => cardioForm(c, c.id)))
	};
}

/** Wartender Outbox-Eintrag → Formular. */
export function pendingToForm(entry, catalog) {
	const tpl = (entry.tplId && catalog.templates.find((t) => t.id === entry.tplId)) || catalog.templates.find((t) => t.key === entry.tplKey);
	const s = entry.session;
	return {
		kind: s.kind,
		tplName: s.title || tpl?.name || entry.tplKey || fallbackName(s.kind),
		started: toLocalInput(s.started),
		duration_min: String(s.duration_min ?? 0),
		phase: s.phase || '',
		shoulder: shoulderOf(s),
		rpe: Number(s.rpe) || 0,
		note: s.note || '',
		prepDone: Array.isArray(s.prep_done) ? s.prep_done : null,
		exercises: groupSets(entry.sets, catalog.exercises, tpl),
		// src: Index im Outbox-Eintrag, damit die Seite einen nachträglich importierten Ø Puls der richtigen Zeile zuordnet.
		cardio: sortCardio(entry.cardio.map((c, i) => ({ ...cardioForm(c, null), src: i })))
	};
}

/**
 * Fehlertexte je Feld; leer = speicherbar. Nachtragen (backfill): Start nicht in der Zukunft (ohne
 * Toleranz), Ende höchstens 5 min nach jetzt, Dauer 1–600 min.
 */
export function validate(form, now = Date.now(), { backfill = false } = {}) {
	const err = {};
	const started = serverDate(form.started).getTime();
	const dur = num(form.duration_min);
	const minDur = backfill ? 1 : 0;
	if (!form.started || Number.isNaN(started)) err.started = 'Datum und Startzeit fehlen.';
	else if (started > now + (backfill ? 0 : 60 * 60 * 1000)) err.started = 'Liegt in der Zukunft.';
	else if (backfill && Number.isFinite(dur) && started + dur * 60000 > now + 5 * 60000) err.started = 'Endet in der Zukunft.';
	if (!Number.isInteger(dur) || dur < minDur || dur > LIMIT.minutes) err.duration_min = `Ganze Minuten zwischen ${minDur} und ${LIMIT.minutes}.`;
	form.exercises.forEach((ex, i) =>
		// Nachtragen (L-V06, G20 A): ganz leere Übungen werden beim Speichern weggelassen, nicht geprüft
		(backfill && exEmpty(ex) ? [] : ex.sets).forEach((s, j) => {
			const t = ex.tracking;
			if (!SET_TYPES.includes(s.type ?? '')) err[`type.${i}.${j}`] = 'Satzart wählen';
			const rpe = Number(s.rpe ?? 0);
			if (!(rpe >= 0 && rpe <= 10)) err[`rpe.${i}.${j}`] = 'Reserve 0–10 wählen';
			// Leer heißt „fehlt“, nicht „außerhalb des Bereichs“ (UX-Prüfung E47)
			const empty = (v) => v === '' || v == null;
			if (t !== 'bodyweight' && !validKg(t === 'time' ? num(s.kg) || 0 : num(s.kg))) err[`kg.${i}.${j}`] = empty(s.kg) ? 'Gewicht fehlt' : `Gewicht 0–${LIMIT.kg}\u00a0kg`;
			if (t === 'time') {
				if (!validSeconds(num(s.seconds))) err[`sec.${i}.${j}`] = empty(s.seconds) ? 'Sekunden fehlen' : `Sekunden 1–${LIMIT.seconds}`;
			} else if (!validReps(num(s.reps))) err[`reps.${i}.${j}`] = empty(s.reps) ? 'Wdh fehlt' : `Wdh: ganze Zahl 0–${LIMIT.reps}`;
		})
	);
	form.cardio.forEach((c, i) => {
		if (backfill && cardioEmpty(c)) return;
		const m = num(c.minutes);
		// L-E40: Minuten nie aus dem Plan vorbelegt; fehlen sie, fragt das Feld nach der echten Dauer
		if (!(m > 0 && m <= LIMIT.minutes)) err[`minutes.${i}`] = String(c.minutes ?? '').trim() === '' && c.plannedMin ? `Wie viele Minuten warst du unterwegs? Geplant waren ${c.plannedMin}\u00a0min.` : `1–${LIMIT.minutes} min`;
	});
	return err;
}

/**
 * Sammelmeldung der Speicherleiste (UX-Prüfung V16): nennt, wo etwas zu prüfen ist, statt „die markierten Felder“.
 * err = Ergebnis von `validate`; je Satz eine Nennung („Beinpresse Satz 2“), höchstens drei, dann „…“.
 */
export function checkText(err, form) {
	const names = [...new Set(Object.keys(err).map((k) => {
		const [f, i, j] = k.split('.');
		if (f === 'started') return 'Datum und Startzeit';
		if (f === 'duration_min') return 'Dauer';
		if (f === 'minutes') return 'Ausdauer-Minuten';
		return `${form.exercises[Number(i)]?.name || 'Übung'} Satz ${Number(j) + 1}`;
	}))];
	if (!names.length) return '';
	return `Bitte prüfen: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ' …' : ''}.`;
}

// Eigengewicht ohne kg, Zeit ohne Wdh (0); Sekunden nur bei Zeit. set_no fortlaufend über alle Sätze der
// Übung (Aufwärmsätze, Arbeits- und Drop-Sätze in der Reihenfolge des Formulars).
const setsOf = (form) =>
	form.exercises.flatMap((ex) =>
		ex.sets.map((raw, i) => {
			const s = normalizeSet(raw);
			const t = ex.tracking;
			const kg = t === 'bodyweight' || t === 'time' ? num(s.kg) || 0 : num(s.kg);
			const u = raw.unsure;
			const unsure = !!u && u.kg === raw.kg && u.reps === raw.reps && u.seconds === raw.seconds;
			return { id: s.id, key: ex.key, set_no: i + 1, kg, reps: t === 'time' ? 0 : num(s.reps), seconds: t === 'time' ? num(s.seconds) : 0, type: s.type, failure: s.failure, rpe: s.rpe, unsure };
		})
	);
const withSeconds = (data, sec) => (sec ? { ...data, seconds: sec } : data);
const kindFields = (s) => ({ type: s.type, failure: s.failure, rpe: s.rpe });
/**
 * Daten der Teilkarte aus dem gespeicherten Stand (P56-2, Konzept extras-p56.md 3.4): Bestwerte gegen die Einheiten, die
 * vorher begonnen haben (`recordsAt`). Nur die Felder, die `shareContent` liest.
 */
export function shareDataOf(form, entries = []) {
	const sets = setsOf(form);
	const started = fromLocalInput(form.started);
	const name = Object.fromEntries(form.exercises.map((ex) => [ex.key, ex.name]));
	const trk = Object.fromEntries(form.exercises.map((ex) => [ex.key, ex.tracking || 'weight_reps']));
	const records = recordsAt({ started, sets }, entries, (k) => trk[k] || 'weight_reps').map((r) => ({ ...r, name: name[r.key] || r.key, tracking: trk[r.key] }));
	return {
		started, kind: form.kind, name: form.tplName, duration_min: num(form.duration_min),
		sets: sets.filter(isWork).length,
		zone2: form.cardio.reduce((a, c) => a + (num(c.minutes) || 0), 0),
		records
	};
}

/** Volumen ohne Aufwärmsätze (Drop-Sätze zählen mit), bei Kurzhanteln beide Hanteln (`ref`, L-E06). */
// Sätze ohne Werte (Nachtragen, L-V06) zählen nicht mit
export const volumeOf = (form) =>
	Math.round(form.exercises.reduce((a, ex) => a + setsVolume(setsOf({ exercises: [ex] }).filter(countsToVolume), volumeFactor(ex.ref)), 0));
/** Zählt das Volumen irgendwo beide Hanteln? Dann erklärt es ein Info-Knopf. */
export const hasDumbbells = (form) => form.exercises.some((ex) => volumeFactor(ex.ref) > 1);

// Nur diese Felder ändert das Bearbeiten. Alles andere (plan_trace, sets_planned, prep_done, template, hr_*)
// bleibt unverändert: Server-Einheiten bekommen nur geänderte Felder (buildChanges), wartende Einträge
// behalten ihr session-Objekt (applyToPending).
function sessionFields(form) {
	const started = fromLocalInput(form.started);
	const duration = num(form.duration_min);
	return {
		started,
		ended: new Date(new Date(started).getTime() + duration * 60000).toISOString(),
		duration_min: duration,
		phase: form.phase,
		shoulder: form.shoulder == null ? 0 : Math.round(form.shoulder),
		shoulder_none: form.shoulder == null,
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

	// Nur Einträge mit Server-ID: ein nach dem Speichern übernommener Stand kennt die IDs neuer Sätze nicht (EINHEIT-01)
	const oldSets = Object.fromEntries(setsOf(original).filter((s) => s.id).map((s) => [s.id, s]));
	const newSets = setsOf(form);
	const keep = new Set(newSets.filter((s) => s.id).map((s) => s.id));
	for (const id of Object.keys(oldSets)) if (!keep.has(id)) ops.push({ col: 'set_logs', op: 'delete', id });
	for (const s of newSets) {
		// Ohne ID oder am Server inzwischen weg (anderes Gerät): neu anlegen
		if (!s.id || !oldSets[s.id]) {
			ops.push({ col: 'set_logs', op: 'create', data: { ...withSeconds({ session: sessionId, exercise: exIdByKey[s.key], set_no: s.set_no, kg: s.kg, reps: s.reps }, s.seconds), ...kindFields(s), ...(s.unsure ? { unsure: true } : {}) } });
			continue;
		}
		const o = oldSets[s.id];
		const data = { ...withSeconds({ set_no: s.set_no, kg: s.kg, reps: s.reps }, s.seconds || o.seconds), ...kindFields(s) };
		// Übung getauscht (L-E24): der Satz bleibt derselbe Datensatz und wechselt nur die Übung
		if (o.key !== s.key) data.exercise = exIdByKey[s.key];
		const moved = o.set_no !== s.set_no || o.kg !== s.kg || o.reps !== s.reps || o.seconds !== s.seconds || o.key !== s.key;
		// „Bitte prüfen“ auch am Server: korrigierte Werte nehmen es weg, sonst zählte der Satz nie als Bestwert
		if (o.unsure !== s.unsure) data.unsure = s.unsure;
		if (moved || o.unsure !== s.unsure || o.type !== s.type || o.failure !== s.failure || o.rpe !== s.rpe) ops.push({ col: 'set_logs', op: 'update', id: s.id, data });
	}

	const oldCardio = Object.fromEntries(original.cardio.filter((c) => c.id).map((c) => [c.id, c]));
	const keepC = new Set(form.cardio.filter((c) => c.id).map((c) => c.id));
	for (const id of Object.keys(oldCardio)) if (!keepC.has(id)) ops.push({ col: 'cardio_logs', op: 'delete', id });
	for (const c of form.cardio) {
		const details = cardioDetails(c.device, c);
		if (!c.id || !oldCardio[c.id]) {
			ops.push({ col: 'cardio_logs', op: 'create', data: { session: sessionId, phase: c.phase, role: c.role, device: c.device, minutes: num(c.minutes), ...details } });
			continue;
		}
		// Nicht mehr passende oder geleerte Angaben werden auf 0 (= keine Angabe) gesetzt.
		const data = { phase: c.phase, role: c.role, device: c.device, minutes: num(c.minutes) };
		for (const f of DETAILS) data[f] = details[f] ?? 0;
		const o = oldCardio[c.id];
		const before = { phase: o.phase, role: o.role, device: o.device, minutes: num(o.minutes) };
		const od = cardioDetails(o.device, o);
		for (const f of DETAILS) before[f] = od[f] ?? 0;
		if (DETAILS.concat(['phase', 'role', 'device', 'minutes']).some((k) => before[k] !== data[k])) ops.push({ col: 'cardio_logs', op: 'update', id: c.id, data });
	}
	return ops;
}

/**
 * Server-Einheit samt Sätzen und Cardio frisch laden und als Formular liefern. Auch als Ausgangsstand eines zweiten
 * Speicherversuchs, wenn beim ersten die Antwort ganz fehlte (Status 0, Korrektur A3): Ob der Batch ausgeführt ist, ist
 * dann offen; gegen den frischen Stand gerechnet legt der zweite Versuch nichts doppelt an.
 */
export async function loadServerForm(ref, catalog) {
	const filter = pb.filter('session = {:id}', { id: ref });
	const [session, sets, cardio] = await Promise.all([
		pb.collection('sessions').getOne(ref),
		pb.collection('set_logs').getFullList({ filter, sort: 'set_no' }),
		pb.collection('cardio_logs').getFullList({ filter })
	]);
	return { session, form: serverToForm({ session, sets: sets.filter((s) => s.session === ref), cardio: cardio.filter((c) => c.session === ref) }, catalog) };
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
		sets: setsOf(form).map(({ key, set_no, kg, reps, seconds, type, failure, rpe, unsure }) => ({ ...withSeconds({ key, set_no, kg, reps }, seconds), type, failure, rpe, ...(unsure ? { unsure: true } : {}) })),
		cardio: form.cardio.map((c) => ({ phase: c.phase, role: c.role, device: c.device, minutes: num(c.minutes), ...cardioDetails(c.device, c) }))
	};
}

// ---------- Satz ändern und Übung tauschen (L-E24) ----------

/** Text einer Satzkachel wie in der Einheit („62,5 kg × 9“, „45 s + 5 kg“, „12 Wdh“); ohne Werte „offen“. */
export function setTileText(s, tracking) {
	if (!setFilled(s, tracking)) return 'offen';
	return formatSet({ kg: String(s.kg).replace(',', '.'), reps: s.reps, seconds: s.seconds }, tracking);
}

/**
 * Prüft die Werte aus dem Sheet „Satz ändern“: Fehlertexte je Feld mit Feldname und Bereich (L-V19/L-E04:
 * „Satzgewicht 0–1000 kg“, nie nur „Gewicht“). Leer = in Ordnung.
 */
export function setErrors(v, tracking) {
	const err = {};
	const empty = (x) => x === '' || x == null;
	if (tracking !== 'bodyweight' && !validKg(tracking === 'time' && empty(v.kg) ? 0 : num(v.kg))) err.kg = `Satzgewicht 0–${LIMIT.kg}\u00a0kg`;
	if (tracking === 'time') {
		if (!validSeconds(num(v.seconds))) err.seconds = `Sekunden 1–${LIMIT.seconds}`;
	} else if (!validReps(num(v.reps))) err.reps = `Wdh 0–${LIMIT.reps}`;
	return err;
}

/**
 * Übung `i` im Formular gegen `next` (Katalog-Übung) tauschen; die Sätze bleiben mit allen Werten. Steht `next` schon in der
 * Einheit, hängen die Sätze dort an (eine Übung je Einheit). Die Erfassungsart richtet sich nach den gespeicherten Werten,
 * damit nichts verloren geht. → Index der Übung mit den Sätzen danach, -1 ohne Tausch.
 */
export function swapExercise(form, i, next) {
	const ex = form.exercises[i];
	if (!ex || !next?.key || next.key === ex.key) return -1;
	const raw = ex.sets.map((s) => ({ kg: num(s.kg), reps: num(s.reps), seconds: num(s.seconds) }));
	const at = form.exercises.findIndex((x) => x.key === next.key);
	if (at >= 0) {
		const target = form.exercises[at];
		if (!target.ref) target.ref = loadRefOf(next);
		target.sets.push(...ex.sets.map((s) => ({ ...s })));
		target.tracking = recordedTracking(target.tracking, target.sets.map((s) => ({ kg: num(s.kg), reps: num(s.reps), seconds: num(s.seconds) })));
		form.exercises.splice(i, 1);
		return at > i ? at - 1 : at;
	}
	ex.key = next.key;
	ex.name = next.name || next.key;
	ex.tracking = recordedTracking(trackingOf(next), raw);
	ex.ref = loadRefOf(next); // Gewichtsbezug der neuen Übung (Volumen, Feldbeschriftung)
	return i;
}

// ---------- Einheit nachtragen ----------

/** Vorwerte aus tl-last (letzter Arbeitssatz) als Formularsatz, passend zur Erfassungsart. */
function lastAsSet(list, tracking) {
	const x = (list || []).filter(isWork).at(-1);
	if (!x) return emptySet(tracking);
	if (tracking === 'time') return emptySet(tracking, { kg: numIn(Number(x.kg) || 0), reps: '0', seconds: Number(x.seconds) > 0 ? String(x.seconds) : '' });
	if (tracking === 'bodyweight') return emptySet(tracking, { kg: '0', reps: String(Number(x.reps) || '') });
	return emptySet(tracking, { kg: numIn(Number(x.kg) || 0), reps: String(Number(x.reps) || '') });
}

/**
 * Formular für eine nachgetragene Einheit (routine null = ohne). Mit Routine: je Übung des Plans so viele
 * Arbeitssätze wie geplant (Vorwerte aus `last`), je Cardio-Item ein Eintrag mit Rolle, Zone 2, Dauer und
 * Aktivität aus der Vorgabe bzw. `cardioLast` (tl-cardio-last). Checklisten und Dehnen werden nicht erfasst.
 */
export function backfillForm({ routine = null, plan = null, kind = 'kraft', started, duration_min, last = {}, cardioLast = {}, exercises = [], history = [] }) {
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	const blocks = plan?.blocks || [];
	const formKind = routine ? (routine.kind === 'ausdauer' ? 'ausdauer' : 'kraft') : kind === 'ausdauer' ? 'ausdauer' : 'kraft';
	const list = [];
	for (const it of blocks.flatMap((b) => b.items)) {
		if (it.type !== 'sets') continue;
		const tracking = it.tracking || trackingOf(byKey[it.key]);
		let ex = list.find((e) => e.key === it.key);
		if (!ex) {
			ex = { ...formExercise(byKey[it.key] || { key: it.key, name: it.name }, it.key), name: byKey[it.key]?.name || it.name || it.key, tracking };
			list.push(ex);
		}
		// Ohne graue Vorwerte (L-V06): Sätze leer, „geplant …“ darüber, „Wie geplant“ füllt die Werte von zuletzt
		const n = Number(it.sets) || 1;
		for (let i = 0; i < n; i++) ex.sets.push(emptySet(ex.tracking));
		const ref = lastAsSet(last[it.key], ex.tracking);
		ex.planned = { n: ex.sets.length, set: setFilled(ref, ex.tracking) ? ref : null };
	}
	const cardio = blocks.flatMap((b) => b.items).filter((it) => it.type === 'timer').map((it) => {
		const pre = partPrefill(it, cardioLast);
		const role = itemRole(it);
		const sec = Number(it.seconds) || 0;
		// Gerät (L-V08, L-E18): erst aus der letzten Einheit dieser Routine mit derselben Rolle, sonst tl-cardio-last,
		// sonst das zuletzt genutzte Gerät dieser Rolle. Minuten nur als Platzhalter „geplant …“, Watt und Puls nie vorbelegt.
		// Eine Vorgabe des Blocks (Gerät in der Routine) geht vor, wie in der Einheit.
		const { device, from } = prefillDevice(it, { routineId: routine?.id, history, last: cardioLast });
		return { id: null, phase: phaseOf(it), role, device, minutes: '', plannedMin: sec ? Math.max(1, Math.round(sec / 60)) : 0, from, ...Object.fromEntries(DETAILS.map((f) => [f, ''])), speed_kmh: numIn(pre.speed_kmh), incline_pct: numIn(pre.incline_pct) };
	});
	return {
		kind: formKind,
		tplName: routine?.name || fallbackName(formKind),
		started: started ? toLocalInput(started instanceof Date ? started.toISOString() : started) : '',
		duration_min: String(duration_min ?? ''),
		phase: '',
		shoulder: null,
		rpe: 0,
		note: '',
		prepDone: [],
		exercises: list,
		cardio: sortCardio(cardio)
	};
}

/** „geplant: 3 Sätze · 40 kg × 12“ (L-V06); ohne Vorwert nur die Anzahl. */
export function plannedLine(ex) {
	const p = ex?.planned;
	if (!p) return '';
	const n = p.n === 1 ? '1 Satz' : `${p.n} Sätze`;
	return `geplant: ${n}${p.set ? ` · ${formatSet({ kg: String(p.set.kg).replace(',', '.'), reps: p.set.reps, seconds: p.set.seconds }, ex.tracking)}` : ''}`;
}
/** „Wie geplant“: alle Sätze mit dem Vorwert füllen (nur mit Vorwert). */
export function fillPlanned(ex) {
	if (!ex?.planned?.set) return false;
	ex.sets = ex.sets.map((s) => ({ ...s, kg: ex.planned.set.kg, reps: ex.planned.set.reps, seconds: ex.planned.set.seconds }));
	return true;
}
// Ein Satz ohne jede eigene Eingabe (Eigengewicht/Zeit tragen 0 kg als Vorgabe)
const setUntouched = (s, t) => (t === 'time' ? !filled(s.seconds) && !(num(s.kg) > 0) : t === 'bodyweight' ? !filled(s.reps) : !filled(s.kg) && !filled(s.reps));
/** Übung ohne jede Eingabe (wird beim Nachtragen weggelassen). */
export const exEmpty = (ex) => (ex?.sets || []).every((s) => setUntouched(s, ex.tracking));
/** Ausdauer-Eintrag ohne Minuten und Werte (wird beim Nachtragen weggelassen). */
export const cardioEmpty = (c) => !filled(c.minutes) && !DETAILS.some((f) => num(c[f]) > 0);
/** Formular ohne leere Übungen und Ausdauer-Einträge; `dropped` nennt die Weggelassenen (G20 A, angekündigt). */
export function withoutEmpty(form) {
	const ex = form.exercises.filter((x) => !exEmpty(x));
	const cardio = form.cardio.filter((c) => !cardioEmpty(c));
	const dropped = [...form.exercises.filter(exEmpty).map((x) => x.name), ...form.cardio.filter(cardioEmpty).map((c) => (c.device ? activityLabel(c.device) : 'Ausdauer'))];
	return { form: { ...form, exercises: ex, cardio }, dropped };
}
/** „6 Übungen ohne Werte werden weggelassen“ (Speicherleiste beim Nachtragen). */
export function droppedText(n) {
	if (!n) return '';
	return n === 1 ? '1 Eintrag ohne Werte wird weggelassen' : `${n} Einträge ohne Werte werden weggelassen`;
}

// ---------- Leseansicht (L-V02) ----------

/**
 * Sätze einer Übung für die Leseansicht: Kopf „3 Sätze“ (nur Arbeitssätze); mit Aufwärm- oder Drop-Sätzen eine Zeile je
 * Satz („Aufwärmen 40 kg × 10“, „+ Drop 45 kg × 8“, Reserve bzw. Versagen angehängt), sonst die Kurzzeile.
 */
export function setRows(ex) {
	const sets = (ex?.sets || []).filter((s) => setFilled(s, ex.tracking));
	const work = sets.filter(isWork).length;
	const head = work === 1 ? '1 Satz' : `${work} Sätze`;
	if (!sets.some((s) => !isWork(s))) return { head, rows: null, line: setsLine(ex) };
	const rows = sets.map((s) => {
		const v = formatSet({ kg: String(s.kg).replace(',', '.'), reps: s.reps, seconds: s.seconds }, ex.tracking);
		const effort = effortText(s);
		const kind = isWarmup(s) ? 'warmup' : isDrop(s) ? 'drop' : 'work';
		return { kind, text: `${kind === 'warmup' ? 'Aufwärmen ' : kind === 'drop' ? '+ Drop ' : ''}${v}${effort ? ` · ${effort}` : ''}` };
	});
	return { head, rows, line: '' };
}

/** Ausdauer-Teil in zwei Zeilen: „Rad · Aufwärmen · 8 min“ / „125 W · Ø Puls 119 /min“ (Puls zuletzt; leer = null). */
export function cardioRead(c) {
	const label = CARDIO_TYPES.find((t) => t.key === cardioType(c))?.label || 'Ausdauer';
	const m = num(c.minutes);
	const title = [c.device ? activityLabel(c.device) || c.device : '', label, m > 0 ? unit(m, 'min') : ''].filter(Boolean).join(' · ');
	const values = Object.fromEntries(DETAILS.filter((f) => f !== 'avg_hr').map((f) => [f, num(c[f]) || 0]));
	const parts = [detailsText(c.device, values), num(c.avg_hr) > 0 ? `Ø Puls ${unit(num(c.avg_hr), '/min')}` : ''].filter(Boolean);
	return { title, values: parts.length ? parts.join(' · ') : null };
}

/** Geplante Arbeitssätze eines Plans (für sets_planned). */
export const plannedSets = (plan) => (plan?.blocks || []).flatMap((b) => b.items).filter((it) => it.type === 'sets').reduce((a, it) => a + (Number(it.sets) || 0), 0);

/**
 * Outbox-Eintrag aus dem Nachtragen-Formular, mit denselben Feldern wie eine Einheit aus dem Studio
 * (über applyToPending). Titel = Routinenname bzw. '' (Listen zeigen dann Kraft/Ausdauer).
 */
export function buildBackfillEntry(form, { routine = null, plan = null, clientId }) {
	const entry = {
		client_id: clientId,
		tplKey: routine?.key || '',
		tplId: routine?.id || '',
		session: { title: routine?.name || '', kind: form.kind === 'ausdauer' ? 'ausdauer' : 'kraft', phase: '', sets_planned: routine ? plannedSets(plan) : 0, prep_done: [] },
		sets: [],
		cardio: []
	};
	const out = applyToPending(entry, withoutEmpty(form).form);
	// Ohne Arbeitssatz keine Kraft (wie in der Einheit, UX-Prüfung E5/G-W11)
	if (out.session.kind === 'kraft' && !out.sets.some(isWork)) out.session.kind = 'ausdauer';
	return out;
}

// ---------- Nachtragen: Kurzzeilen (Einfach 3.3) ----------

const filled = (v) => v !== '' && v != null && Number.isFinite(Number(String(v).replace(',', '.')));
// Hat ein Satz alle Werte seiner Erfassungsart?
const setFilled = (s, tracking) => (tracking === 'time' ? filled(s.seconds) && Number(String(s.seconds).replace(',', '.')) > 0 : tracking === 'bodyweight' ? filled(s.reps) : filled(s.kg) && filled(s.reps));
/** Hat jeder Satz einer Übung schon Werte (aus „Letztes Mal“ vorbelegt)? Ohne Vorwert bleibt die Übung offen. */
export function prefilled(ex) {
	if (!ex?.sets?.length) return false;
	return ex.sets.every((s) => setFilled(s, ex.tracking));
}

/**
 * Werte einer Übung in einer Zeile: gleiche Sätze hintereinander zusammengefasst („3 × 42,5 kg × 12“), sonst je Satz mit „ · “.
 * Ein Satz ohne alle Werte heißt „offen“ (nie „0 kg × 0“, das sähe vorbelegt aus); ganz ohne Werte „Noch keine Werte“.
 */
export function setsLine(ex) {
	const sets = ex?.sets || [];
	if (!sets.some((s) => setFilled(s, ex.tracking))) return 'Noch keine Werte';
	const parts = [];
	for (const s of sets) {
		const text = setFilled(s, ex.tracking) ? formatSet({ kg: String(s.kg).replace(',', '.'), reps: s.reps, seconds: s.seconds }, ex.tracking) : 'offen';
		const last = parts.at(-1);
		if (last && last.text === text) last.n++;
		else parts.push({ text, n: 1 });
	}
	return parts.map((p) => (p.n > 1 ? `${p.n} × ${p.text}` : p.text)).join(' · ');
}

// ---------- Nachtragen: Tag wählen (L-V07) ----------

const WD_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/**
 * Letzter ausgefallener Plantag der letzten 7 Tage (ohne heute): ein Tag mit fester Plan-Einheit und ohne Einheit.
 * `planOn(plan, date)` aus schedule.js; `entries` aus knownEntries. → Date (12:00) oder null.
 */
export function lastMissedDay(plan, entries, planOn, now = new Date()) {
	const done = new Set((entries || []).map((e) => dayKey(serverDate(e.started))));
	for (let i = 1; i <= 7; i++) {
		const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
		if (done.has(dayKey(d))) continue;
		if (planOn(plan, d).some((e) => !e.optional)) return d;
	}
	return null;
}

/** Chips „Heute · Gestern · Sa., 12.12.“; `missed` kommt dazu, wenn es älter als gestern ist. → [{ key, label, date }] */
export function dayChoices(now = new Date(), missed = null) {
	const at = (i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
	const list = [{ key: dayKey(at(0)), label: 'Heute', date: at(0) }, { key: dayKey(at(1)), label: 'Gestern', date: at(1) }];
	if (missed && !list.some((c) => c.key === dayKey(missed))) list.push({ key: dayKey(missed), label: `${WD_SHORT[missed.getDay()]}., ${missed.getDate()}.${missed.getMonth() + 1}.`, date: missed });
	return list;
}
export { dayKey };
