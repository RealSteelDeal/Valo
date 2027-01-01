import { pb } from './pb.js';
import { lastWriteAt } from './writes.js';
import { csvCell } from './csv.js';
import { activityLabel } from './cardio.js';
import { hiddenIds } from './deleteHidden.js';
import { sessionLoad } from './metrics.js';
import { planTemplates, fromLegacy } from './data.js';
import { isWork, countsToVolume, normalizeSet, rirLabel } from './sets.js';
import { loadRefOf } from './loadRef.js';
import { loadRefUnit } from './words.js';
import { readPlanTrace } from './plantrace.js';
import { countsForWho, activityLabel as outsideLabel, intensityOf } from './activity.js';
import { briskExtra, isBriskActivity } from './brisk.js';
import { weekStreak } from './records.js';
import { readOutbox, readUploaded, recentUploads } from './outbox.js';
import { weekStart, serverDate } from './dates.js';
import { isImported } from './importMark.js';

export { weekStart };

const KEY = 'tl-stats';
/** Felder der Aktivitäten für Auswertungen: nie `note` (Freitext, nicht ins CSV und nicht in den Cache). */
export const ACTIVITY_FIELDS = 'id,started,duration_min,type,intensity,km,avg_hr,client_id';
const DAY = 86400000;
const EMPTY = { at: null, sessions: [], sets: [], cardio: [], activities: [] };

export const WHO_MINUTES = 150;

/**
 * Soll und WHO-Empfehlung in einem Satz (Prüfung 14. 12. 2026, V2/S33): Die 150 min stehen nie ohne Bezug neben dem Soll.
 * Bonus-Tage zählen nicht zum Soll, ihre Minuten aber zur Ausdauer.
 */
export function whoNote(soll) {
	const who = `${WHO_MINUTES}\u00a0min`;
	if (!soll) return `Die WHO empfiehlt ${who} Ausdauer pro Woche.`;
	if (soll >= WHO_MINUTES) return `${soll}\u00a0min stehen in deinem Wochenplan. Das deckt die WHO-Empfehlung von ${who} ab.`;
	return `${soll}\u00a0min stehen in deinem Wochenplan. Die WHO empfiehlt ${who}; Bonus-Tage und sonstige Aktivitäten bringen dich näher hin.`;
}
/** Rückfall für Wochen ohne goal_log: 2× Kraft. */
export const KRAFT_SOLL = 2;

// Der Cache gehört zum Konto, das ihn geladen hat: nach einem Kontowechsel nichts Fremdes zeigen.
// Der zuletzt gelesene Text bleibt samt Ergebnis im Speicher (Code-Review 23. 12. 2026, SEITEN-02): Seiten fragen den
// Stand in `$derived` und Handlern oft hintereinander ab, jedes Mal wurde der ganze Verlauf neu aus dem Text gelesen.
// Aufrufer ändern das Ergebnis nicht (wer ändert, schreibt eine Kopie zurück, siehe `patchCachedActivity`).
let memo = { raw: null, value: null };
function readCache() {
	try {
		const raw = localStorage.getItem(KEY);
		if (raw !== memo.raw) memo = { raw, value: JSON.parse(raw) };
		const cached = memo.value;
		return cached && cached.user === pb.authStore.record?.id ? cached : null;
	} catch { return null; }
}

/** Zuletzt geladener Stand ohne Netzabfrage (z. B. für Rekorde beim Speichern). */
export function cachedStatsData() {
	return readCache() || EMPTY;
}

/**
 * Rohdaten vom Server; offline der zuletzt geladene Stand. `at` ist der Beginn des Abrufs, nicht seine Antwort:
 * Ein Abruf, der während eines Uploads läuft, kennt die Einheit nicht (oder nur halb), also darf `recentUploads`
 * sie nicht als bekannt ansehen. Kommt eine ältere Antwort nach einer neueren, bleibt die neuere stehen.
 */
export function loadStatsData({ maxAge = 0 } = {}) {
	const user = pb.authStore.record?.id;
	// Frisch genug (EINHEIT-06, SEITEN-01): seit dem letzten gelungenen Abruf dieses Tabs sind höchstens `maxAge` ms
	// vergangen und nichts wurde geschrieben. Dann der Stand aus dem Speicher statt vier Abrufen über den ganzen Verlauf.
	if (maxAge > 0 && fresh.user === user && isFresh(maxAge) && lastWriteAt() < fresh.at && !(typeof navigator !== 'undefined' && navigator.onLine === false)) {
		const cached = readCache();
		if (cached) return Promise.resolve({ ...cached, offline: false });
	}
	// Zwei Aufrufer zugleich (Verlauf und seine Liste) teilen sich einen Abruf, wenn seit dessen Beginn nichts
	// geschrieben wurde. Ohne `maxAge` immer ein eigener Abruf (z. B. gleich nach dem Hochladen).
	if (maxAge > 0 && running?.user === user && lastWriteAt() < running.started) return running.promise;
	const promise = fetchStatsData().finally(() => { if (running?.promise === promise) running = null; });
	running = { user, promise, started: clock() };
	return promise;
}

const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
let fresh = { at: -Infinity, wall: 0, user: null };
// Beide Uhren: `performance.now()` steht in WebKit, solange das Gerät schläft (eine Stunde gesperrt gälte als frisch),
// die Wanduhr kann springen. Frisch nur, wenn beide es sagen. Ohne Netz nie (die Seite zeigt dann „Kein Netz“).
const isFresh = (maxAge) => clock() - fresh.at < maxAge && Date.now() - fresh.wall >= 0 && Date.now() - fresh.wall < maxAge;
let running = null;
/** Sätze ohne leere Felder ablegen: Ein langer Verlauf (z. B. aus Strong übernommen) braucht so rund 40 % weniger Platz; `setRow` ergänzt sie. */
const slim = (rows) => rows.map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v)));
/** Wie lange Start, Verlauf und Pausen-Sheet den zuletzt geladenen Stand ohne neuen Abruf nehmen (G). */
export const STATS_FRESH_MS = 30000;

async function fetchStatsData() {
	const at = new Date().toISOString();
	const started = clock();
	try {
		const [sessions, sets, cardio, fetched] = await Promise.all([
			pb.collection('sessions').getFullList({ fields: 'id,template,title,kind,phase,started,duration_min,shoulder,shoulder_none,rpe,sets_planned,prep_done,client_id,hr_avg,hr_max,plan_trace' }),
			pb.collection('set_logs').getFullList({ fields: 'session,exercise,set_no,kg,reps,seconds,type,failure,rpe,unsure' }),
			pb.collection('cardio_logs').getFullList({ fields: 'session,phase,role,device,minutes,speed_kmh,incline_pct,watts,avg_hr,distance_km,level,rpm,spm,steps,kcal,elev_m,floors' }),
			// Aktivitäten außerhalb (P4-2) ohne Notiz. Scheitert nur dieser Abruf, bleibt der letzte Stand statt alles offline.
			pb.collection('activities').getFullList({ fields: ACTIVITY_FIELDS }).catch(() => undefined)
		]);
		const activities = Array.isArray(fetched) ? fetched : readCache()?.activities || [];
		const data = { at, user: pb.authStore.record?.id, sessions, sets, cardio, activities };
		const newer = readCache();
		if (newer?.at && newer.at > at) return { ...newer, offline: false };
		// „Frisch“ nur, wenn der Stand auch im Speicher liegt (voll oder gesperrt: sonst käme beim nächsten Mal ein alter)
		// und alle vier Abrufe gelangen. Beginn des Abrufs zählt: Was währenddessen geschrieben wurde, kennt er vielleicht nicht.
		let stored = false;
		try { localStorage.setItem(KEY, JSON.stringify({ ...data, sets: slim(sets) })); stored = true; } catch { /* voll oder gesperrt */ }
		if (stored && Array.isArray(fetched)) fresh = { at: started, wall: Date.parse(at), user: data.user };
		return { ...data, offline: false };
	} catch {
		return { ...(readCache() || EMPTY), offline: true };
	}
}

/**
 * Aktivität im Auswertungs-Cache nach Bearbeiten (fields) bzw. Löschen (null) am Server nachziehen: Sonst zählten
 * Startseite und Auswertung offline bis zum nächsten Abruf den alten Stand. Nur Felder aus `ACTIVITY_FIELDS`.
 */
export function patchCachedActivity(id, fields) {
	const cached = readCache();
	if (!cached || !Array.isArray(cached.activities) || !cached.activities.some((a) => a?.id === id)) return;
	const keys = ACTIVITY_FIELDS.split(',');
	const pick = (a) => Object.fromEntries(keys.filter((k) => k in a).map((k) => [k, a[k]]));
	const activities = cached.activities.flatMap((a) => (a?.id !== id ? [a] : fields ? [{ ...a, ...pick(fields), id }] : []));
	try { localStorage.setItem(KEY, JSON.stringify({ ...cached, activities })); } catch { /* voll oder gesperrt */ }
}

/** Einheit im Auswertungs-Cache entfernen, nachdem sie am Server gelöscht ist (L-W05). */
export function dropCachedSession(id) {
	const cached = readCache();
	if (!cached || !Array.isArray(cached.sessions) || !cached.sessions.some((x) => x?.id === id)) return;
	const keep = (x) => x?.session !== id;
	const next = { ...cached, sessions: cached.sessions.filter((x) => x?.id !== id), sets: (cached.sets || []).filter(keep), cardio: (cached.cardio || []).filter(keep) };
	try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* voll oder gesperrt */ }
}

// Altzeilen ohne Rolle: Aufwärmen → warm, `ausdauer` → main. `phase` hieß seit den Routinen „Zone 2 ja/nein“ (Merkmal bleibt für alte Clients).
export const cardioRole = (c) => (['warm', 'main', 'cool'].includes(c?.role) ? c.role : c?.phase === 'aufwaermen' ? 'warm' : 'main');
const setRow = (key, x) => {
	const { type, failure, rpe } = normalizeSet(x);
	return { key, set_no: x.set_no, kg: Number(x.kg) || 0, reps: Number(x.reps) || 0, seconds: Number(x.seconds) || 0, type, failure, rpe, ...(x.unsure ? { unsure: true } : {}) };
};
const cardioRow = (c) => ({
	phase: c.phase, role: cardioRole(c), device: c.device || '', minutes: Number(c.minutes) || 0,
	speed_kmh: Number(c.speed_kmh) || 0, incline_pct: Number(c.incline_pct) || 0, watts: Number(c.watts) || 0, avg_hr: Number(c.avg_hr) || 0,
	distance_km: Number(c.distance_km) || 0, level: Number(c.level) || 0, rpm: Number(c.rpm) || 0, spm: Number(c.spm) || 0, steps: Number(c.steps) || 0,
	kcal: Number(c.kcal) || 0, elev_m: Number(c.elev_m) || 0, floors: Number(c.floors) || 0
});
const fallbackName = (kind) => (kind === 'kraft' ? 'Kraft' : 'Ausdauer');

/**
 * Server-Einheiten und wartende Outbox-Einträge zu einer Liste zusammenführen.
 * Ein Outbox-Eintrag gewinnt gegen die Server-Einheit mit gleicher client_id,
 * weil deren Kind-Datensätze nach einem Abbruch noch unvollständig sein können.
 * Name: Titel der Einheit (Routinenname beim Training), sonst der heutige Vorlagenname.
 * template (Routinen-id, wartend wie beim Upload), setsPlanned, prepDone und planTrace (null = unbekannt) sind
 * für „Plan aktualisieren“; planTrace gehört nie ins CSV.
 */
export function buildEntries(data, outbox, catalog) {
	const exKey = Object.fromEntries(catalog.exercises.map((e) => [e.id, e.key]));
	const tplById = Object.fromEntries(catalog.templates.map((t) => [t.id, t]));
	const tplByKey = Object.fromEntries(catalog.templates.map((t) => [t.key, t]));
	const pendingIds = new Set(outbox.map((o) => o.client_id));

	const setsBy = {};
	// Ein unvollständiger Cache (`tl-stats` ohne Listen, z. B. nach dem Löschen anderswo) darf Start nicht anhalten
	for (const l of data.sets || []) {
		if (!exKey[l.exercise]) continue;
		if (!setsBy[l.session]) setsBy[l.session] = [];
		setsBy[l.session].push(setRow(exKey[l.exercise], l));
	}
	const cardioBy = {};
	for (const c of data.cardio || []) {
		if (!cardioBy[c.session]) cardioBy[c.session] = [];
		cardioBy[c.session].push(cardioRow(c));
	}

	const server = (data.sessions || [])
		.filter((s) => !s.client_id || !pendingIds.has(s.client_id))
		.map((s) => ({
			id: s.id,
			started: s.started,
			name: s.title || tplById[s.template]?.name || fallbackName(s.kind),
			kind: s.kind,
			phase: s.phase || '',
			shoulder: shoulderOf(s),
			rpe: Number(s.rpe) || 0,
			duration: Number(s.duration_min) || 0,
			hrAvg: Number(s.hr_avg) || 0,
			hrMax: Number(s.hr_max) || 0,
			template: s.template || '',
			setsPlanned: Number(s.sets_planned) || 0,
			prepDone: Array.isArray(s.prep_done) ? s.prep_done : [],
			prepKnown: Array.isArray(s.prep_done),
			planTrace: readPlanTrace(s.plan_trace),
			pending: false,
			// aus Strong bzw. Hevy übernommen: der Gewichtsbezug ist beim Übernehmen gefragt (loadRefReview.js)
			...(isImported(s.client_id) ? { imported: true } : {}),
			sets: (setsBy[s.id] || []).sort((a, b) => a.set_no - b.set_no),
			cardio: cardioBy[s.id] || []
		}));
	// Gerade hochgeladene (recentUploads) zählen wie Server-Einheiten: Link und Anzeige ohne „wartet“.
	// Einträge ohne `session` (fremder oder beschädigter Stand vor der Rückfrage beim Kontowechsel) überspringen
	const pending = outbox.filter((o) => o?.session).map((o) => ({
		id: o.uploadedAt && o.sessionId ? o.sessionId : o.client_id,
		started: o.session.started,
		name: o.session.title || tplById[o.tplId]?.name || tplByKey[o.tplKey]?.name || o.tplKey || fallbackName(o.session.kind),
		kind: o.session.kind,
		phase: o.session.phase || '',
		shoulder: shoulderOf(o.session),
		rpe: Number(o.session.rpe) || 0,
		duration: Number(o.session.duration_min) || 0,
		hrAvg: Number(o.session.hr_avg) || 0,
		hrMax: Number(o.session.hr_max) || 0,
		template: (o.tplId && tplById[o.tplId] ? o.tplId : tplByKey[o.tplKey]?.id) || '',
		setsPlanned: Number(o.session.sets_planned) || 0,
		prepDone: Array.isArray(o.session.prep_done) ? o.session.prep_done : [],
		prepKnown: Array.isArray(o.session.prep_done),
		planTrace: readPlanTrace(o.session.plan_trace),
		pending: !(o.uploadedAt && o.sessionId),
		sets: o.sets.map((x) => setRow(x.key, x)),
		cardio: o.cardio.map(cardioRow)
	}));
	return [...server, ...pending]
		.filter((e) => !Number.isNaN(serverDate(e.started).getTime()))
		.sort((a, b) => serverDate(a.started) - serverDate(b.started));
}

/**
 * Alle bekannten Einheiten: Auswertungsstand + Outbox + eben hochgeladene, die der Stand noch nicht kennen kann
 * (`recentUploads`). Gleich auf Start, in der Einheit (Bestwert live, Rückstufung, Verlauf), im Verlauf und in den
 * lokalen Mitteilungen, damit ein älterer Cache bzw. ein gescheiterter Abruf nach dem Upload nichts vergisst (A18).
 */
export function knownEntries(data, catalog, { outbox = readOutbox(), uploaded = readUploaded(), now = Date.now(), hidden = hiddenIds() } = {}) {
	// Einheiten, die gerade auf das Löschen warten (L-W05), sind schon weg
	return buildEntries(data, [...outbox, ...recentUploads(uploaded, data?.at || '', now)], catalog).filter((e) => !hidden.has(e.id));
}

const parseDate = (v) => serverDate(v);

/**
 * Aktivitäten außerhalb des Studios (P4-2) aus dem Auswertungsstand (`data.activities`, fehlt in älteren Caches),
 * der Warteschlange (`tl-activity-outbox`) und eben hochgeladenen Datensätzen (`uploaded`, bis der nächste Abruf sie
 * bringt). Bei gleicher client_id gewinnt der wartende Eintrag. `counts` = zählt zu den 150 min der WHO
 * (`countsForWho`). Getrennt von `buildEntries`: Aktivitäten sind keine Einheiten (Konzept koerper-p4.md 6.1).
 * `brisk` = zählt doppelt (Stufe „anstrengend“, brisk.js).
 * → [{ id, client_id, started, duration, type, intensity, km, counts, brisk, pending }], nach Start sortiert.
 */
export function buildActivities(data, queue = [], uploaded = [], hidden = hiddenIds()) {
	const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
	const waiting = new Set(list(queue).map((a) => a.client_id).filter(Boolean));
	const seen = new Set();
	const server = [...list(data?.activities), ...list(uploaded)].filter((a) => {
		const key = a.id || a.client_id;
		if (!key || seen.has(key) || (a.client_id && waiting.has(a.client_id))) return false;
		seen.add(key);
		return true;
	});
	const row = (a, pending) => ({
		id: pending ? a.client_id : a.id,
		client_id: a.client_id || '',
		started: a.started,
		duration: Number(a.duration_min) || 0,
		type: a.type || '',
		intensity: a.intensity || '',
		km: Number(a.km) || 0,
		avg_hr: Number(a.avg_hr) || 0,
		counts: countsForWho(a),
		brisk: isBriskActivity(a),
		pending
	});
	return [...server.map((a) => row(a, false)), ...list(queue).map((a) => row(a, true))]
		.filter((a) => !hidden.has(a.id))
		.filter((a) => !Number.isNaN(parseDate(a.started).getTime()))
		.sort((a, b) => parseDate(a.started) - parseDate(b.started));
}

/**
 * Pro Einheit: schwerstes Gewicht (Gegengewicht: geringstes), Ø und meiste Wiederholungen je Satz, längste
 * Haltezeit und Satzzahl aus den Arbeitssätzen; Volumen (Σ kg × Wdh) mit Drop-, ohne Aufwärmsätze, mal `factor`
 * (bei Kurzhanteln 2: beide Hanteln, `volumeFactor`, L-E06).
 * Einheiten ohne Arbeitssatz der Übung fehlen.
 */
export function exerciseSeries(entries, key, tracking = '', factor = 1) {
	// Gegengewicht: weniger ist besser, je Einheit zählt das geringste.
	const best = tracking === 'assisted' ? Math.min : Math.max;
	const out = [];
	for (const e of entries) {
		const all = e.sets.filter((s) => s.key === key);
		const sets = all.filter(isWork);
		if (!sets.length) continue;
		const reps = sets.reduce((a, s) => a + s.reps, 0);
		out.push({
			date: serverDate(e.started),
			kg: best(...sets.map((s) => s.kg)),
			reps: Math.round((reps / sets.length) * 10) / 10,
			maxReps: Math.max(...sets.map((s) => s.reps)),
			seconds: Math.max(...sets.map((s) => s.seconds || 0)),
			volume: Math.round(all.filter(countsToVolume).reduce((a, s) => a + s.kg * s.reps, 0) * factor),
			sets: sets.length,
			pending: e.pending
		});
	}
	return out;
}

/**
 * Einheiten für Anzeige und Hinweise (31. 12. 2026, Lukas): Ohne Schulter-Einschränkung im Profil (`asks` aus
 * `asksShoulder`) gilt der gespeicherte Schulterwert überall als nicht angegeben, auch für Tipps und Dämpfung; er bleibt
 * gespeichert (CSV, Datenexport) und kommt mit einer neuen Einschränkung zurück.
 */
export const shoulderEntries = (entries, asks) => (asks ? entries : (entries || []).map((e) => (e.shoulder == null ? e : { ...e, shoulder: null })));

/** Schulterwert einer Einheit; null = nicht angegeben (`shoulder_none`, seit E2). Ältere Einheiten haben immer einen Wert. */
export const shoulderOf = (s) => (s?.shoulder_none || s?.shoulder == null ? null : Number(s.shoulder) || 0);

export const shoulderSeries = (entries) =>
	entries.filter((e) => e.shoulder != null).map((e) => ({ date: serverDate(e.started), value: e.shoulder, pending: e.pending }));

/** ISO-Kalenderwoche (Woche mit dem Donnerstag zählt). */
export function isoWeek(d) {
	const th = weekStart(d);
	th.setDate(th.getDate() + 3);
	const jan1 = new Date(th.getFullYear(), 0, 1);
	return { year: th.getFullYear(), week: 1 + Math.floor(Math.round((th - jan1) / DAY) / 7) };
}

/**
 * Rückfall für Konten ohne goal_log: Ausdauer-Soll = 2 × alle Cardio-Minuten (Aufwärmen und Ausdauer) der
 * Kraft-Vorlage im Format 1 in der Phase (eigene Kopie vor der Standardvorlage); ein Topf seit 7. 12. 2026,
 * gleich `cardioSoll` in `push/scheduled.go`.
 */
export function legacyZone2Soll(templates, phaseKey) {
	const kraft = planTemplates(templates).find((t) => t.kind === 'kraft' && t.phases?.length);
	if (!kraft) return 0;
	const phase = kraft.phases.find((p) => p.key === phaseKey) ? phaseKey : kraft.phases[0].key;
	const day = (fromLegacy(kraft, phase, []).blocks || [])
		.filter((b) => b.type === 'cardio')
		.reduce((a, b) => a + (b.items || []).reduce((c, it) => c + (Number(it.seconds) || 0), 0), 0);
	return KRAFT_SOLL * Math.round(day / 60);
}

/** (G) Ab so vielen Minuten Ausdauer erledigt eine Einheit ohne Arbeitssatz einen Termin (L-S02, von der App festgelegt). */
export const COUNT_MIN = 10;

/**
 * Zählt die Einheit für einen Termin (L-S02)? Nicht, wenn sie erkennbar leer ist: kein Arbeitssatz, weniger als
 * `COUNT_MIN` Minuten Cardio und eine bekannte Dauer unter `COUNT_MIN` Minuten (versehentlich gestartet). Ohne Dauer
 * (Altdaten) bzw. mit längerer Dauer zählt sie nach ihrer Art, damit Sätze, die der Katalog noch nicht kennt, nichts
 * zurücknehmen. Eine leere Einheit zählt nirgends (seit 19. 12. 2026): kein Termin, keine Woche (`weekSummary`), keine
 * Serie, kein Meilenstein, keine Monatszahl, kein Wochenrückblick (Go `SessionCounts`, gemeinsame Fälle in
 * backend/push/testdata/session_counts.json). → 'kraft' | 'ausdauer' | null
 */
export function countsFor(e) {
	if (!e) return null;
	const sets = (e.sets || []).filter(isWork).length;
	const cardio = (e.cardio || []).reduce((a, c) => a + (Number(c.minutes) || 0), 0);
	const short = e.duration > 0 && e.duration < COUNT_MIN; // 0 = unbekannt (Outbox ohne Ende), wie Go `weekSessions`
	if (!sets && cardio < COUNT_MIN && short) return null;
	return e.kind === 'kraft' || e.kind === 'ausdauer' ? e.kind : null;
}

/**
 * Die letzten `weeks` Wochen bis einschließlich der aktuellen, älteste zuerst.
 * `goal`: { kraft, zone2 } oder (Wochenstart) => { kraft, zone2 } – das Soll, das in der Woche galt.
 * Ausdauer (`zone2`, ein Topf seit 7. 12. 2026) = alle Cardio-Teile der Einheiten plus die Minuten zählender sonstiger
 * Aktivitäten (WHO ab mittlerer Intensität), seit 15. 12. 2026 gezählt: zügige Minuten doppelt (brisk.js, Konzept
 * ausdauer-anstrengend.md). `real` = echte Minuten, `extra` = Zuschlag, `zone2` = `real` + `extra` (gegen Soll und WHO);
 * `warm` ist 0, `total` = `zone2`.
 * `activities` (aus `buildActivities`, P4-2): jede Aktivität zählt in `bonus`, die Minuten der zählenden in `zone2`;
 * dazu `outside` (diese Minuten, echt) und `outsideCount` (Anzahl). Nie Kraft oder Trainingslast. Ohne die Option bleibt das
 * Ergebnis ohne `outside`/`outsideCount`.
 */
// Einträge einmal nach Wochenstart (Montag 00:00 Ortszeit) ordnen (Code-Review 23. 12. 2026, LOG2-12): Vorher lief
// pro Woche ein Filter mit neuem Datum über den ganzen Verlauf, die Serie rechnet über alle Wochen seit der ersten Einheit.
function byWeek(list, dateOf) {
	const map = new Map();
	for (const x of list || []) {
		const d = dateOf(x);
		if (Number.isNaN(+d)) continue;
		const k = weekStart(d).getTime();
		if (!map.has(k)) map.set(k, []);
		map.get(k).push(x);
	}
	return map;
}

export function weekSummary(entries, { goal = { kraft: KRAFT_SOLL, zone2: 0 }, now = new Date(), weeks = 8, activities } = {}) {
	const out = [];
	const entryWeeks = byWeek(entries, (e) => serverDate(e.started));
	const activityWeeks = activities ? byWeek(activities, (a) => parseDate(a.started)) : null;
	const current = weekStart(now);
	for (let i = weeks - 1; i >= 0; i--) {
		const start = new Date(current);
		start.setDate(start.getDate() - i * 7);
		const inWeek = (entryWeeks.get(start.getTime()) || []).filter(countsFor);
		const studio = inWeek.reduce((a, e) => a + e.cardio.reduce((b, c) => b + c.minutes, 0), 0);
		const acts = activityWeeks?.get(start.getTime()) || [];
		const outside = acts.filter((a) => a.counts).reduce((x, a) => x + a.duration, 0);
		const extra = inWeek.reduce((a, e) => a + e.cardio.reduce((b, c) => b + briskExtra(c), 0), 0)
			+ acts.filter((a) => a.counts && a.brisk).reduce((x, a) => x + a.duration, 0);
		const real = studio + outside;
		const zone2 = real + extra;
		const rated = inWeek.filter((e) => e.rpe >= 1);
		const g = typeof goal === 'function' ? goal(start) : goal;
		const { year, week } = isoWeek(start);
		out.push({
			key: `${year}-W${String(week).padStart(2, '0')}`,
			week,
			start,
			kraft: inWeek.filter((e) => e.kind === 'kraft').length,
			kraftSoll: Number.isFinite(g?.kraft) ? g.kraft : KRAFT_SOLL,
			bonus: inWeek.filter((e) => e.kind !== 'kraft').length + acts.length,
			zone2,
			real,
			extra,
			warm: 0,
			total: zone2,
			load: inWeek.reduce((a, e) => a + sessionLoad(e.rpe, e.duration), 0),
			rated: rated.length,
			rpeAvg: rated.length ? rated.reduce((a, e) => a + e.rpe, 0) / rated.length : 0,
			soll: Number.isFinite(g?.zone2) ? g.zone2 : 0,
			pending: inWeek.some((e) => e.pending) || acts.some((a) => a.pending),
			...(activities ? { outside, outsideCount: acts.length } : {})
		});
	}
	return out;
}

/**
 * Wochen von der Woche der ersten Einheit bis einschließlich der von `now` (mindestens 1). Fenster für die Serie,
 * damit sie nicht an der Länge eines Anzeige-Fensters (8 bzw. 26 Wochen) stehen bleibt.
 */
export function streakSpan(entries, now = new Date()) {
	if (!entries?.length) return 1;
	const first = Math.min(...entries.map((e) => +parseDate(e.started)));
	if (!Number.isFinite(first)) return 1;
	return Math.max(1, Math.round((weekStart(now) - weekStart(new Date(first))) / (7 * DAY)) + 1);
}

/**
 * Die Serie (Wochen in Folge mit erfülltem Kraft-Soll, `weekStreak`) über alle Wochen seit der ersten Einheit –
 * dieselbe Zahl auf Startseite, Auswertung und in den Meilensteinen „Serie“ (EF-2). `paused` (Woche → bool) wie bei `weekStreak`.
 */
export function streakFor(entries, { goal, now = new Date(), paused } = {}) {
	const weeks = weekSummary(entries, { goal, now, weeks: Math.max(2, streakSpan(entries, now)) });
	return weekStreak(weeks, { paused });
}

/**
 * „Soll erfüllt“ (Paket 3 A20, Erfolge EF-1, G): jeder Soll-Teil > 0 ist erreicht (Kraft und Ausdauer); eine Woche
 * ohne jedes Soll ist weder erfüllt noch Soll-Woche (false). Rein; gezählt wird über `weekSummary`-Wochen. Die Serie
 * (`weekStreak`) bleibt beim Kraft-Soll; `weekMet` brauchen Meilensteine (EF-2) und „Woche geschafft“ (EF-3).
 */
/** Ausdauer-Soll der Woche erreicht: gerundet wie die Anzeige (59,6 von 60 min zählt als 60). Eine Regel für „Woche geschafft“ und die Monatsaufgabe (LOG2-05). */
export const enduranceMet = (w) => Math.round(Number(w?.zone2) || 0) >= Math.round(Number(w?.soll) || 0);

export function weekMet(w) {
	if (!w) return false;
	const kSoll = Number(w.kraftSoll) || 0;
	const zSoll = Number(w.soll) || 0;
	if (kSoll <= 0 && zSoll <= 0) return false;
	return (Number(w.kraft) || 0) >= kSoll && enduranceMet(w);
}

/**
 * Teaser „Trainingslast“: Ø der abgeschlossenen Wochen (höchstens 4) ab `from` (Woche der ersten Einheit), nur Wochen
 * mit Anstrengungsangabe (`rated`), sonst drückte eine Woche ohne Angabe den Schnitt. `n` = gemittelte Wochen für die
 * Beschriftung; erst ab 2 Wochen ein Wert (G), eine einzelne Woche ist kein Schnitt.
 */
export function loadAverage(weeks, from = null) {
	const done = weeks.slice(0, -1).filter((k) => !from || k.start >= from).slice(-4).filter((k) => k.rated > 0 && k.load > 0);
	if (done.length < 2) return { avg: 0, n: 0 };
	return { avg: done.reduce((a, k) => a + k.load, 0) / done.length, n: done.length };
}

const pad = (n) => String(n).padStart(2, '0');
/** CSV behält zweistellige Tage und Monate („06.12.2026“), die Anzeige nicht („6.12.2026“). */
const csvDate = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
export const fmtDate = (d) => `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
const dec = (n) => (n === '' || n == null ? '' : String(n).replace('.', ','));
const cell = csvCell;

// Neue Spalten („Sekunden“, Satzart, RIR, Versagen; P4-2 „Strecke km“, „Intensität“; L-E06 „Bezug“ der kg) stehen hinten, damit bestehende
// Auswertungen ihre Spalten behalten.
export const CSV_HEADER = ['Datum', 'Einheit', 'Phase', 'Typ', 'Übung / Gerät', 'Satz', 'kg', 'Wdh', 'Minuten', 'Schulter', 'Status', 'km/h', 'Steigung %', 'Watt', 'Ø Puls', 'Anstrengung', 'Puls Ø Einheit', 'Puls max Einheit', 'Sekunden', 'Satzart', 'RIR', 'Versagen', 'Strecke km', 'Intensität', 'Stufe', 'U/min', 'Schritte/min', 'Schritte', 'Bezug', 'kcal', 'Höhenmeter', 'Stockwerke'];
/** Typ der CSV-Zeile einer sonstigen Aktivität (außerhalb des Studios). */
export const CSV_OUTSIDE = 'Sonstige Aktivität';
const SET_KIND = { '': 'Arbeitssatz', warmup: 'Aufwärmen', drop: 'Drop' };

/** Art einer Cardio-Zeile aus der Rolle. */
export function cardioType(c) {
	const role = cardioRole(c);
	if (role === 'warm') return 'Aufwärmen';
	if (role === 'cool') return 'Cool-down';
	return 'Ausdauer';
}

/**
 * Langformat für Excel (AT): Semikolon, Dezimalkomma, CRLF. Eine Zeile pro Satz bzw. Cardio-Eintrag; mit
 * `activities` (aus `buildActivities`) dazu eine Zeile je sonstiger Aktivität (Typ „Sonstige Aktivität“, Art als
 * „Übung / Gerät“, Minuten, Strecke und Intensität), chronologisch einsortiert. Notizen nie.
 */
export function toCsv(entries, exercises, activities = []) {
	const name = Object.fromEntries(exercises.map((e) => [e.key, e.name]));
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	// Worauf sich die kg beziehen („kg je Hantel“ …), damit Kurzhanteln in Auswertungen nicht als Gesamtgewicht gelten
	const ref = (s) => loadRefUnit(loadRefOf(byKey[s.key] ?? {}));
	const rows = [CSV_HEADER];
	const items = [...entries.map((e) => ({ at: serverDate(e.started), e })), ...activities.map((a) => ({ at: parseDate(a.started), a }))]
		.sort((x, y) => x.at - y.at);
	for (const { e, a, at } of items) {
		if (a) {
			rows.push([csvDate(at), '', '', CSV_OUTSIDE, outsideLabel(a.type), '', '', '', dec(a.duration), '', a.pending ? 'nicht hochgeladen' : '', '', '', '', a.avg_hr > 0 ? a.avg_hr : '', '', '', '', '', '', '', '', a.km ? dec(a.km) : '', intensityOf(a.intensity)?.label || '', '', '', '', '', '', '', '', '']);
			continue;
		}
		const base = [csvDate(serverDate(e.started)), e.name, e.phase];
		const tail = [e.shoulder == null ? '' : dec(e.shoulder), e.pending ? 'nicht hochgeladen' : ''];
		const rpe = e.rpe >= 1 ? e.rpe : '';
		const hr = [e.hrAvg || '', e.hrMax || ''];
		const opt = (v) => (v ? dec(v) : '');
		for (const s of e.sets) rows.push([...base, 'Satz', name[s.key] || s.key, s.set_no, dec(s.kg), s.reps, '', ...tail, '', '', '', '', rpe, ...hr, opt(s.seconds), SET_KIND[s.type || ''] || SET_KIND[''], rirLabel(s.rpe), s.failure ? 'ja' : '', '', '', '', '', '', '', ref(s), '', '', '']);
		for (const c of e.cardio) rows.push([...base, cardioType(c), activityLabel(c.device) || c.device, '', '', '', dec(c.minutes), ...tail, opt(c.speed_kmh), opt(c.incline_pct), opt(c.watts), opt(c.avg_hr), rpe, ...hr, '', '', '', '', opt(c.distance_km), '', opt(c.level), opt(c.rpm), opt(c.spm), opt(c.steps), '', opt(c.kcal), opt(c.elev_m), opt(c.floors)]);
	}
	return rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}
