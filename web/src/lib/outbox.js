import { serverDate } from './dates.js';
import { pb } from './pb.js';
import { uploadsHeld } from './consent.js';
import { cachedCatalog, fetchCatalog } from './data.js';
import { traceForUpload } from './plantrace.js';
import { reachedServer, transientError } from './safeSend.js';
import { FULL_TEXT, LIVE_FULL_TEXT, FULL_HINT_MS, fullTextFor, storeOrFree, storeQuiet, onStorageFull } from './storage.js';

// Gespeicherte Einheiten landen zuerst hier (localStorage) und werden
// hochgeladen, sobald Netz und gültige Anmeldung da sind. Jeder Schritt wird
// gemerkt, damit ein Abbruch mittendrin nichts doppelt anlegt.

const KEY = 'tl-outbox';
const listeners = new Set();

export const readOutbox = () => {
	// nur eine Liste gilt (SYNC-13): Ein Objekt oder Text an der Stelle ließe jeden Aufrufer mit `.filter` scheitern
	try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; }
};
export { FULL_TEXT, LIVE_FULL_TEXT, FULL_HINT_MS, fullTextFor, storeOrFree, storeQuiet, onStorageFull };

/** `tell: false`: nur der Fortschritt innerhalb einer Einheit, den keine Anzeige liest (je Satz ein Rundruf an alle, SYNC-14). */
const writeOutbox = (items, tell = true) => {
	storeOrFree(KEY, JSON.stringify(items));
	if (tell) listeners.forEach((f) => f(items));
};
export const onOutbox = (f) => { listeners.add(f); return () => listeners.delete(f); };

// Gerade hochgeladene Einheiten, bis der Auswertungsstand sie enthält: Sonst fehlt eine eben hochgeladene
// Einheit auf der Startseite (Kalender, Heute-Karte), bis `loadStatsData` zurück ist. Kontodaten (tl-*).
const DONE_KEY = 'tl-outbox-done';
const DONE_KEEP_MS = 2 * 86400000;
const DONE_MAX = 10;
export const readUploaded = () => {
	try { return JSON.parse(localStorage.getItem(DONE_KEY)) || []; } catch { return []; }
};
function rememberUploaded(it, now = Date.now()) {
	const keep = readUploaded().filter((u) => u.client_id !== it.client_id && now - Date.parse(u.uploadedAt) < DONE_KEEP_MS);
	try { localStorage.setItem(DONE_KEY, JSON.stringify([...keep, { ...it, uploadedAt: new Date(now).toISOString() }].slice(-DONE_MAX))); } catch { /* voll */ }
}

/**
 * Hochgeladene Einheiten, die ein Auswertungsstand vom Zeitpunkt `statsAt` (ISO, `tl-stats.at`) noch nicht kennen
 * kann: hochgeladen nach dem Laden und höchstens 2 Tage her. Ist der Stand neuer, gilt er allein (auch wenn die
 * Einheit inzwischen am Server geändert oder gelöscht wurde).
 */
export function recentUploads(list = [], statsAt = '', now = Date.now()) {
	const at = statsAt ? Date.parse(statsAt) : 0;
	return list.filter((u) => u?.sessionId && u.uploadedAt && Date.parse(u.uploadedAt) > (at || 0) && now - Date.parse(u.uploadedAt) < DONE_KEEP_MS);
}

/**
 * Gerade hochgeladene Einheit nach Bearbeiten (fn liefert den neuen Stand im Outbox-Format) oder Löschen (fn = null)
 * am Server nachziehen. Sonst zeigte die Startseite bis zum nächsten erfolgreichen Abruf den alten Stand bzw. eine
 * gelöschte Einheit, weil ihr Auswertungsstand älter als der Upload ist.
 */
export function updateUploaded(sessionId, fn) {
	const list = readUploaded();
	if (!list.some((u) => u.sessionId === sessionId)) return;
	const next = list.flatMap((u) => (u.sessionId !== sessionId ? [u] : fn ? [{ ...fn(u), sessionId, uploadedAt: u.uploadedAt }] : []));
	try { localStorage.setItem(DONE_KEY, JSON.stringify(next)); } catch { /* voll */ }
}

/** client_id einer Einheit: Startzeit (Ziffern) + Zufall, eindeutig je Einheit und Gerät. */
export const newClientId = (startedIso) => String(startedIso).replace(/[^0-9]/g, '').slice(0, 14) + '-' + Math.random().toString(36).slice(2, 6).padEnd(4, '0');

/**
 * Einheit ablegen. Wirft `code: 'full'`, wenn der Speicher voll ist: Dann ist nichts abgelegt, und die Einheit muss
 * stehen bleiben (A5). `user` = Konto, dem sie gehört; der Upload nimmt sie nie unter einem anderen (A12).
 */
export function enqueue(entry) {
	const items = readOutbox();
	const fresh = { ...entry, user: entry.user || pb.authStore.record?.id || '', sessionId: null, doneSets: 0, doneCardio: 0, error: '', sent: entry.sent === true };
	// Dieselbe Einheit noch einmal (zweiter Tipp auf „Speichern“ nach einem Fehler dahinter, SYNC-07): ersetzen statt
	// doppelt ablegen; lädt sie schon hoch (`sessionId`), bleibt der Eintrag, wie er ist.
	const i = items.findIndex((x) => x.client_id === entry.client_id);
	// Inzwischen ganz hochgeladen: ein neuer Eintrag legte alle Sätze noch einmal in dieselbe Einheit
	if (i < 0 && readUploaded().some((u) => u.client_id === entry.client_id)) return;
	if (i < 0) items.push(fresh);
	// einmal gesendet bleibt gesendet: sonst gälte die eigene, ohne Antwort angelegte Einheit als die eines anderen Geräts
	else if (!items[i].sessionId) items[i] = { ...fresh, sent: fresh.sent || items[i].sent === true };
	else return;
	writeOutbox(items);
}

let running = null;
let waitTimer = null;
/**
 * Hat dieses Gerät die Einheit `clientId` als eigene zweite Einheit abgespalten (abweichende Fassung, `from`)? Dann
 * gehört die Einheit, die unter `clientId` am Server steht, dem anderen Gerät.
 */
export const splitOff = (clientId) => [...readOutbox(), ...readUploaded()].some((x) => x.from === clientId);

/**
 * Wartenden Eintrag ändern (fn liefert den neuen Eintrag) oder löschen (fn = null). Wirft 'full' bei vollem Speicher.
 * Nicht während eines Uploads: doFlush schreibt seinen Stand zurück und würde die
 * Änderung überschreiben; ein bereits angelegter Server-Datensatz wäre verwaist.
 */
export function changePending(clientId, fn) {
	if (running) throw new Error('busy');
	const items = readOutbox();
	const i = items.findIndex((x) => x.client_id === clientId);
	if (i < 0) throw new Error('missing');
	// Teilweise hochgeladen: Ändern ginge an den schon angelegten Sätzen vorbei. Mit dauerhaftem Fehler ('partial')
	// bleibt nur Löschen; ohne Fehler läuft der Upload beim nächsten Anlass weiter ('busy'). Löschen samt Einheit am
	// Server (`sessionId`) über `deletePending` (A4).
	if (items[i].sessionId && fn) throw new Error(items[i].error ? 'partial' : 'busy');
	if (fn) items[i] = fn(items[i]);
	else items.splice(i, 1);
	writeOutbox(items);
}

/**
 * Wartenden Eintrag löschen, eine schon (teilweise) angelegte Server-Einheit mit (`removeServer(sessionId)`, A4).
 * Läuft ein Upload, 'busy', ohne die Server-Einheit anzufassen. Der Eintrag verschwindet vor dem Löschen am Server:
 * Ein währenddessen startender Upload fände sonst die Server-Einheit nicht mehr und legte alles neu an. Scheitert das
 * Löschen am Server, kommt der Eintrag unverändert zurück. Gibt den gelöschten Eintrag zurück; 'missing' ohne Eintrag.
 */
export async function deletePending(clientId, removeServer) {
	if (running) throw new Error('busy');
	const entry = readOutbox().find((x) => x.client_id === clientId);
	if (!entry) throw new Error('missing');
	changePending(clientId, null);
	if (!entry.sessionId) return entry;
	try {
		await removeServer(entry.sessionId);
	} catch (e) {
		const cur = readOutbox();
		if (!cur.some((x) => x.client_id === clientId)) writeOutbox([...cur, entry]);
		throw e;
	}
	return entry;
}

/** Laufender Upload (Promise) oder null: Wer die Outbox liest und danach ändern will, wartet ihn ab. */
export const uploading = () => running;

/**
 * Nur ein Tab lädt hoch (Web Locks, SYNC-03): Zwei Tabs lasen sonst denselben Fortschritt und legten jeden Satz
 * doppelt an. Hält ein anderer Tab die Sperre, tut dieser nichts; ohne `navigator.locks` wie bisher.
 */
function oneTab(fn) {
	const locks = typeof navigator !== 'undefined' ? navigator.locks : null;
	if (!locks?.request) return fn();
	let ran = false;
	// Lehnt der Browser die Sperre selbst ab (Dokument nicht aktiv), lädt dieser Tab wie ohne Web Locks hoch
	return locks.request('tl-outbox', { ifAvailable: true }, (lock) => { ran = true; return lock ? fn() : undefined; }).catch((e) => {
		if (ran) throw e;
		return fn();
	});
}

// Unbekannte Übung: Katalog höchstens alle 5 min frisch holen (G), außer jemand tippt „Erneut versuchen“ (`fresh`)
const ASK_EVERY_MS = 5 * 60000;
let askedAt = { keys: '', at: 0 };

export function flush({ fresh = false } = {}) {
	if (fresh) askedAt = { keys: '', at: 0 };
	if (!running) running = oneTab(doFlush).finally(() => (running = null));
	return running;
}

/** Hat die Einheit am Server schon Sätze oder Ausdauer-Teile? */
async function hasChildren(sessionId) {
	const filter = `session="${String(sessionId).replace(/[^0-9A-Za-z_]/g, '')}"`;
	for (const col of ['set_logs', 'cardio_logs']) {
		if ((await pb.collection(col).getFullList({ filter })).length) return true;
	}
	return false;
}

/** So lange nach dem Anlegen kann das andere Gerät noch beim Hochladen sein (G). */
export const OTHER_UPLOAD_MS = 2 * 60000;
const setSig = (s) => [s.exercise, s.set_no, Number(s.kg) || 0, Number(s.reps) || 0, Number(s.seconds) || 0, s.type || ''].join('|');
const cardioSig = (c) => [c.phase || '', c.role || '', Number(c.minutes) || 0, c.device || ''].join('|');
/**
 * Einheit eines anderen Geräts unter derselben Kennung mit dem eigenen Eintrag vergleichen (Lukas 24. 12. 2026, „Bei
 * Abweichung beide behalten“): 'same' = am Server steht dasselbe, 'differs' = dort steht etwas anderes oder weniger,
 * 'wait' = dort steht bisher nur ein Teil des Eigenen und die Einheit ist frisch angelegt (das andere Gerät lädt
 * vermutlich noch hoch).
 */
async function compareServer(it, sessionId, exId, now = Date.now()) {
	const filter = `session="${String(sessionId).replace(/[^0-9A-Za-z_]/g, '')}"`;
	const sets = await pb.collection('set_logs').getFullList({ filter });
	const parts = await pb.collection('cardio_logs').getFullList({ filter });
	const rows = [...sets, ...parts];
	const server = [...sets.map((s) => 's:' + setSig(s)), ...parts.map((c) => 'c:' + cardioSig(c))];
	const mine = [...it.sets.map((s) => 's:' + setSig({ ...s, exercise: exId[s.key] || '' })), ...it.cardio.map((c) => 'c:' + cardioSig(c))];
	const left = [...mine];
	for (const x of server) {
		const i = left.indexOf(x);
		if (i < 0) return 'differs';
		left.splice(i, 1);
	}
	if (!left.length) return 'same';
	// jüngste Spur des anderen Geräts: die Einheit selbst oder ihr zuletzt angelegter Satz bzw. Teil
	const at = (r) => +serverDate(r?.created);
	const session = await pb.collection('sessions').getOne(sessionId);
	const latest = Math.max(...[session, ...rows].map(at).filter((t) => !Number.isNaN(t)), -Infinity);
	return now - latest < OTHER_UPLOAD_MS ? 'wait' : 'differs';
}

async function findSession(clientId) {
	const safe = clientId.replace(/[^0-9A-Za-z-]/g, '');
	try { return (await pb.collection('sessions').getFirstListItem(`client_id="${safe}"`)).id; } catch { return null; }
}

/**
 * Kind-Datensatz anlegen (`list[i]` → `body`). Kam die Antwort (2xx) nicht ganz an, ist er trotzdem angelegt und zählt
 * als erledigt: Anders als Einheiten (client_id) hätte ein zweiter Versuch keinen Schutz vor einem Duplikat. Fehlt die
 * Antwort ganz (Status 0: Netz weg nach dem Absenden), ist offen, ob der Server ihn angelegt hat; der Eintrag merkt
 * sich die Stelle (`unsure`), und der nächste Versuch zählt am Server nach (Korrektur A3): Gibt es dort mehr gleiche
 * Datensätze als davor in der Liste, ist er angelegt. Sätze und Cardio-Teile gehen der Reihe nach hoch, deshalb ist
 * höchstens dieser eine unklar. Die Stelle wird schon vor dem Senden gemerkt (SYNC-01): Stirbt die Seite, während die
 * Anfrage unterwegs ist (App geschlossen, Tab beendet), zählt der Neustart ebenfalls nach statt doppelt anzulegen.
 */
async function created(it, col, bodies, i, save) {
	const body = bodies[i];
	if (it.unsure?.col === col && it.unsure.i === i) {
		const same = (a) => Object.keys(body).every((k) => !(k in a) || String(a[k] ?? '') === String(body[k] ?? ''));
		const server = await pb.collection(col).getFullList({ filter: `session="${String(it.sessionId).replace(/[^0-9A-Za-z_]/g, '')}"` });
		const before = bodies.slice(0, i).filter((b) => b && same(b)).length;
		it.unsure = null;
		if (server.filter(same).length > before) return;
	}
	it.unsure = { col, i };
	save();
	try {
		await pb.collection(col).create(body);
	} catch (e) {
		// Mit Status hat der Server geantwortet: angelegt (Antwort riss ab) oder abgewiesen, beides ist nicht unklar.
		if (reachedServer(e) || Number(e?.status) > 0) it.unsure = null;
		if (reachedServer(e)) return;
		throw e;
	}
	it.unsure = null;
}

function ownerOf() {
	try { return localStorage.getItem('tl-owner'); } catch { return null; }
}

/** Gibt es die Einheit am Server noch? false nur bei 404 (z. B. auf einem anderen Gerät gelöscht). */
async function sessionGone(id) {
	try {
		await pb.collection('sessions').getOne(id);
		return false;
	} catch (e) {
		if (e?.status === 404) return true;
		throw e;
	}
}

const catalogOf = (c) => ({ exercises: Array.isArray(c?.exercises) ? c.exercises : [], templates: Array.isArray(c?.templates) ? c.templates : [] });

async function doFlush() {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
	if (!pb.authStore.isValid) return;
	if (uploadsHeld()) return; // Konto ab dem Stichtag ohne Einwilligung A (Freunde F6): Einheiten warten auf dem Gerät
	const uid = pb.authStore.record?.id;
	// Gerade ein anderes Konto angemeldet (anderer Tab), aber `claimDevice` hat die Daten des vorigen noch nicht
	// entfernt: nichts unter dem neuen Konto hochladen, die Warteschlange gehört dem Besitzer in `tl-owner` (A12).
	const owner = ownerOf();
	if (!uid || (owner && owner !== uid)) return;
	const { templates } = catalogOf(cachedCatalog());
	let { exercises } = catalogOf(cachedCatalog());
	let exId = Object.fromEntries(exercises.map((e) => [e.key, e.id]));
	let asked = false;
	const tplId = Object.fromEntries(templates.map((t) => [t.key, t.id]));
	const tplById = Object.fromEntries(templates.map((t) => [t.id, t]));
	// Einheiten seit den Routinen merken sich die Vorlage per id (tplId), ältere nur per Schlüssel.
	const templateOf = (it) => (it.tplId && tplById[it.tplId] ? it.tplId : tplId[it.tplKey] || '');

	// Der Reihe nach; ein abgewiesener Eintrag (dauerhafte 4xx) bleibt mit Fehler stehen, die nächsten gehen weiter
	// (Korrektur A4, wie die Aktivitäten). Ein vorübergehender Fehler (Netz, Wartung, Anmeldung) bricht ab.
	// Jeder Eintrag einmal je Durchlauf, auch die während des Uploads dazugekommenen; ein gelöschter (Konto gewechselt,
	// Daten gelöscht) steht nicht mehr in der Liste.
	const tried = new Set();
	for (;;) {
		let it = readOutbox().find((x) => !tried.has(x.client_id));
		if (!it) return;
		const id = it.client_id;
		tried.add(id);
		// Eintrag eines anderen Kontos (A12): nie unter diesem hochladen
		if (it.user && it.user !== uid) continue;
		// Fortschritt in den aktuellen Stand schreiben, nicht in eine beim Start gelesene Liste: Was während des
		// Uploads dazukam (enqueue einer neuen Einheit), ginge sonst verloren. Ist der Eintrag weg, nichts zurückschreiben.
		const save = (tell = true) => {
			const cur = readOutbox();
			const i = cur.findIndex((x) => x.client_id === id);
			if (i < 0) return;
			cur[i] = it;
			try { writeOutbox(cur, tell); } catch { /* voll: der Eintrag ersetzt sich selbst, kaum größer; nächster Versuch zählt nach */ }
		};
		let retried = false;
		for (;;) {
			try {
				// Übung, die der Katalog dieses Geräts nicht kennt (am anderen Gerät angelegt, Cache unlesbar; SYNC-02):
				// einmal frisch holen. Fehlt sie danach noch, bleibt der Eintrag mit Fehler stehen; früher fielen ihre
				// Sätze still weg und die Einheit galt als hochgeladen.
				const unknown = () => it.sets.slice(it.doneSets).some((s) => !exId[s.key]);
				const missing = () => [...new Set(it.sets.filter((s) => !exId[s.key]).map((s) => s.key))].sort().join();
				if (unknown() && !asked && !(askedAt.keys === missing() && Date.now() - askedAt.at < ASK_EVERY_MS)) {
					asked = true;
					({ exercises } = catalogOf(await fetchCatalog()));
					exId = Object.fromEntries(exercises.map((e) => [e.key, e.id]));
					askedAt = { keys: missing(), at: Date.now() };
				}
				if (unknown()) throw Object.assign(new Error('unknown exercise'), { status: 422, reason: 'exercise' });
				if (!it.sessionId) {
					// `sent`: false = von diesem Stand abgelegt und noch nie gesendet, true = schon einmal gesendet,
					// fehlt = Eintrag eines älteren Stands. Vor dem Senden gemerkt, damit ein Neustart mitten in der
					// Anfrage die eigene Einheit von der eines anderen Geräts unterscheidet.
					const never = it.sent === false;
					if (it.sent !== undefined) { it.sent = true; save(); }
					try {
						const template = templateOf(it);
						const title = it.session.title || tplById[template]?.name || '';
						// plan_trace im selben Create; ältere Einträge haben keins, dann fehlt das Feld (= unbekannt).
						const rec = await pb.collection('sessions').create({ ...traceForUpload(it.session), title, user: uid, template, client_id: it.client_id });
						it.sessionId = rec.id;
					} catch (e) {
						// 400 = client_id schon vergeben; reachedServer = angelegt, nur die Antwort kam nicht an.
						// nie gesendet und abgewiesen: nichts angelegt. Sofort zurückstellen, sonst hielte ein Abbruch im
						// Folgenden (Suche, Vergleich) die Einheit des anderen Geräts beim nächsten Mal für die eigene.
						if (never && e?.status === 400 && !reachedServer(e)) { it.sent = false; save(); }
						const existing = e?.status === 400 || reachedServer(e) ? await findSession(it.client_id) : null;
						// `sent` bleibt true: Ein früherer Versuch kann die Einheit angelegt haben, auch wenn dieser abgewiesen wurde
						if (!existing) throw e;
						// Dieselbe laufende Einheit auf zwei Geräten ohne Netz beendet (Lukas 24. 12. 2026): Die Kennung
						// ist die der laufenden Einheit, das zweite Gerät findet sie am Server vor. Hat dieses Gerät sie
						// sicher nicht selbst angelegt (nie gesendet) oder hat sie dort schon Sätze, ist es die des anderen
						// Geräts; in sie hochladen legte alle Sätze doppelt an. Steht dort dasselbe, gilt sie und der
						// Eintrag entfällt. Weicht sie ab, geht die eigene Fassung unter einer neuen Kennung als zweite
						// Einheit hoch (nichts geht verloren, eine lässt sich im Verlauf löschen).
						if (e?.status === 400 && !reachedServer(e) && (never || (it.sent === true && await hasChildren(existing)))) {
							const how = await compareServer(it, existing, exId);
							if (how === 'wait') {
								// kein anderer Auslöser kommt sicher: nach der Frist selbst noch einmal versuchen
								if (!waitTimer) {
									waitTimer = setTimeout(() => { waitTimer = null; flush(); }, OTHER_UPLOAD_MS);
									waitTimer.unref?.(); // Node-Tests: der Wecker hält den Prozess nicht offen
								}
								break;
							}
							const rest = readOutbox();
							if (rest.some((x) => x.client_id === id)) {
								if (how === 'same') {
									rememberUploaded({ ...it, sessionId: existing });
									try { writeOutbox(rest.filter((x) => x.client_id !== id)); } catch { /* kürzer als vorher */ }
								} else {
									// neue Kennung, nicht in `tried`: dieselbe Runde lädt sie gleich hoch
									const own = { ...it, from: id, client_id: newClientId(it.session?.started || new Date().toISOString()), sent: false, sessionId: null, doneSets: 0, doneCardio: 0, unsure: null, error: '' };
									try { writeOutbox(rest.map((x) => (x.client_id === id ? own : x))); } catch { /* kaum größer */ }
								}
							}
							break;
						}
						it.sessionId = existing;
					}
					save();
				}
				// Einträge älterer Stände ohne Satztyp/Reserve: Arbeitssatz ohne Angabe.
				const sets = it.sets.map((s) => ({ session: it.sessionId, exercise: exId[s.key] || '', set_no: s.set_no, kg: s.kg, reps: s.reps, seconds: Number(s.seconds) || 0, rpe: Number(s.rpe) || 0, type: s.type || '', failure: !!s.failure, unsure: !!s.unsure }));
				while (it.doneSets < it.sets.length) {
					await created(it, 'set_logs', sets, it.doneSets, () => save(false));
					it.doneSets++;
					save(false);
				}
				const cardio = it.cardio.map((c) => ({ session: it.sessionId, ...c }));
				while (it.doneCardio < it.cardio.length) {
					await created(it, 'cardio_logs', cardio, it.doneCardio, () => save(false));
					it.doneCardio++;
					save(false);
				}
				const rest = readOutbox();
				if (rest.some((x) => x.client_id === id)) {
					rememberUploaded(it); // vor dem Melden, damit die Startseite sie im selben Schritt übernimmt
					try { writeOutbox(rest.filter((x) => x.client_id !== id)); } catch { /* kürzer als vorher: geht praktisch immer */ }
				}
				break;
			} catch (e) {
				// Teil einer halb hochgeladenen Einheit abgewiesen: Gibt es die Einheit am Server nicht mehr (auf einem
				// anderen Gerät gelöscht), einmal ganz neu anlegen statt die Warteschlange zu blockieren (A4).
				if (!retried && it.sessionId && !transientError(e)) {
					let gone;
					try { gone = await sessionGone(it.sessionId); } catch { gone = false; }
					if (gone) {
						retried = true;
						it = { ...it, sessionId: null, doneSets: 0, doneCardio: 0, unsure: null };
						save();
						continue;
					}
				}
				// Netz weg oder Server-Fehler: Stand bleibt erhalten, nächster Versuch später.
				const transient = transientError(e);
				it.error = transient && (e?.status === 0 || e?.isAbort) ? '' : String(e?.message || e).slice(0, 200);
				// Status für den deutschen Text der Hinweisleiste (`uploadErrorText`); der SDK-Text ist meist englisch
				it.errorStatus = it.error ? Number(e?.status) || 0 : 0;
				if (it.error && e?.reason) it.errorCode = e.reason;
				else delete it.errorCode;
				save();
				if (transient) return;
				break;
			}
		}
	}
}

if (typeof window !== 'undefined') {
	window.addEventListener('online', () => flush());
}
