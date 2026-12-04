import { pb } from './pb.js';
import { cachedCatalog } from './data.js';
import { traceForUpload } from './plantrace.js';

// Gespeicherte Einheiten landen zuerst hier (localStorage) und werden
// hochgeladen, sobald Netz und gültige Anmeldung da sind. Jeder Schritt wird
// gemerkt, damit ein Abbruch mittendrin nichts doppelt anlegt.

const KEY = 'tl-outbox';
const listeners = new Set();

export const readOutbox = () => {
	try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
};
const writeOutbox = (items) => {
	localStorage.setItem(KEY, JSON.stringify(items));
	listeners.forEach((f) => f(items));
};
export const onOutbox = (f) => { listeners.add(f); return () => listeners.delete(f); };

/** client_id einer Einheit: Startzeit (Ziffern) + Zufall, eindeutig je Einheit und Gerät. */
export const newClientId = (startedIso) => String(startedIso).replace(/[^0-9]/g, '').slice(0, 14) + '-' + Math.random().toString(36).slice(2, 6);

export function enqueue(entry) {
	const items = readOutbox();
	items.push({ ...entry, sessionId: null, doneSets: 0, doneCardio: 0, error: '' });
	writeOutbox(items);
}

let running = null;

/**
 * Wartenden Eintrag ändern (fn liefert den neuen Eintrag) oder löschen (fn = null).
 * Nicht während eines Uploads: doFlush schreibt seinen Stand zurück und würde die
 * Änderung überschreiben; ein bereits angelegter Server-Datensatz wäre verwaist.
 */
export function changePending(clientId, fn) {
	if (running) throw new Error('busy');
	const items = readOutbox();
	const i = items.findIndex((x) => x.client_id === clientId);
	if (i < 0) throw new Error('missing');
	if (items[i].sessionId) throw new Error('busy');
	if (fn) items[i] = fn(items[i]);
	else items.splice(i, 1);
	writeOutbox(items);
}

/** Laufender Upload (Promise) oder null: Wer die Outbox liest und danach ändern will, wartet ihn ab. */
export const uploading = () => running;

export function flush() {
	if (!running) running = doFlush().finally(() => (running = null));
	return running;
}

async function findSession(clientId) {
	const safe = clientId.replace(/[^0-9A-Za-z-]/g, '');
	try { return (await pb.collection('sessions').getFirstListItem(`client_id="${safe}"`)).id; } catch { return null; }
}

async function doFlush() {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
	if (!pb.authStore.isValid) return;
	const { exercises, templates } = cachedCatalog();
	const exId = Object.fromEntries(exercises.map((e) => [e.key, e.id]));
	const tplId = Object.fromEntries(templates.map((t) => [t.key, t.id]));
	const tplById = Object.fromEntries(templates.map((t) => [t.id, t]));
	// Einheiten seit den Routinen merken sich die Vorlage per id (tplId), ältere nur per Schlüssel.
	const templateOf = (it) => (it.tplId && tplById[it.tplId] ? it.tplId : tplId[it.tplKey] || '');
	const uid = pb.authStore.record?.id;

	let items = readOutbox();
	while (items.length) {
		const it = items[0];
		// Fortschritt in den aktuellen Stand schreiben, nicht in die beim Start gelesene Liste: Was während des
		// Uploads dazukam (enqueue einer neuen Einheit), ginge sonst verloren. Ist der Eintrag weg (Konto
		// gewechselt, Daten gelöscht), nichts zurückschreiben.
		const save = () => {
			const cur = readOutbox();
			if (cur[0]?.client_id !== it.client_id) return;
			cur[0] = it;
			items = cur;
			writeOutbox(cur);
		};
		try {
			if (!it.sessionId) {
				try {
					const template = templateOf(it);
					const title = it.session.title || tplById[template]?.name || '';
					// plan_trace im selben Create; ältere Einträge haben keins, dann fehlt das Feld (= unbekannt).
					const rec = await pb.collection('sessions').create({ ...traceForUpload(it.session), title, user: uid, template, client_id: it.client_id });
					it.sessionId = rec.id;
				} catch (e) {
					const existing = e?.status === 400 ? await findSession(it.client_id) : null;
					if (!existing) throw e;
					it.sessionId = existing;
				}
				save();
			}
			while (it.doneSets < it.sets.length) {
				const s = it.sets[it.doneSets];
				// Einträge älterer Stände ohne Satztyp/Reserve: Arbeitssatz ohne Angabe.
				if (exId[s.key]) await pb.collection('set_logs').create({ session: it.sessionId, exercise: exId[s.key], set_no: s.set_no, kg: s.kg, reps: s.reps, seconds: Number(s.seconds) || 0, rpe: Number(s.rpe) || 0, type: s.type || '', failure: !!s.failure });
				it.doneSets++;
				save();
			}
			while (it.doneCardio < it.cardio.length) {
				await pb.collection('cardio_logs').create({ session: it.sessionId, ...it.cardio[it.doneCardio] });
				it.doneCardio++;
				save();
			}
			items = readOutbox();
			if (items[0]?.client_id === it.client_id) {
				items = items.slice(1);
				writeOutbox(items);
			}
		} catch (e) {
			// Netz weg oder Server-Fehler: Stand bleibt erhalten, nächster Versuch später.
			it.error = e?.status === 0 || e?.isAbort ? '' : String(e?.message || e).slice(0, 200);
			save();
			return;
		}
	}
}

if (typeof window !== 'undefined') {
	window.addEventListener('online', () => flush());
}
