import { pb } from './pb.js';
import { readNotify } from './notify.js';
import { isNative } from './platform.js';
import { localSchedule, localCancel, refreshLocalPlan, cancelAllLocal, localEnabled } from './localNotify.js';
import { uploadMessage } from './notifyText.js';
import { DEVICE, syncRemote, dropRemote } from './apnsPush.js';

// Web Push: Gerät an- und abmelden, Pausen-/Timer-/Upload-Meldungen beim Server planen.
// Geplant wird nur, wenn dieses Gerät angemeldet ist; Fehler (z. B. kein Netz) werden
// still ignoriert – die App zeigt Pausen und Timer ohnehin selbst an.

export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** 'ok' | 'install' (iOS: erst zum Home-Bildschirm) | 'native' (iPhone-App, kein Web Push) | 'none' */
export function pushSupport() {
	if (typeof window === 'undefined') return 'none';
	if (isNative()) return 'native';
	if (isIos() && !isStandalone()) return 'install';
	if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'none';
	return 'ok';
}

export const permission = () => (typeof Notification === 'undefined' ? 'default' : Notification.permission);

// Abo dieses Geräts verloren (Neu-Abonnieren endgültig gescheitert): Einstellungen sagen es, bis man wieder ein- oder ausschaltet.
export const LOST = 'tl-push-lost';
export function pushLost() {
	try { return !!localStorage.getItem(LOST) && !deviceEnabled(); } catch { return false; }
}
function loseDevice() {
	try { localStorage.removeItem(DEVICE); localStorage.setItem(LOST, '1'); } catch { /* voll oder gesperrt */ }
}
/**
 * Endgültig abgelehnt; Ausfall (5xx), zu viele Anfragen (429), abgelaufene Anmeldung (401) und eine noch offene
 * Einwilligung sagen nichts über das Abo.
 */
const refused = (e) => e?.response?.data?.consent?.code !== 'consent_required' && (e?.name === 'NotAllowedError' || (e?.status >= 400 && e.status < 500 && ![401, 408, 429].includes(e.status)));

export function deviceEnabled() {
	try { return !!localStorage.getItem(DEVICE); } catch { return false; }
}

function keyBytes(b64) {
	const s = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
	return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

function sameKey(sub, key) {
	const k = sub.options?.applicationServerKey;
	if (!k) return true;
	const a = new Uint8Array(k);
	const b = keyBytes(key);
	return a.length === b.length && a.every((v, i) => v === b[i]);
}

async function register(sub) {
	const j = sub.toJSON();
	await pb.send('/api/push/subscribe', {
		method: 'POST',
		body: { endpoint: j.endpoint, keys: j.keys, origin: location.origin }
	});
	localStorage.setItem(DEVICE, j.endpoint);
	localStorage.removeItem(LOST);
}

/** Muss aus einem Tipp heraus aufgerufen werden (iOS fragt sonst nicht nach). */
export async function enablePush() {
	const perm = await Notification.requestPermission();
	if (perm !== 'granted') throw new Error(perm === 'denied' ? 'denied' : 'dismissed');
	await subscribeDevice(await navigator.serviceWorker.ready);
}

async function subscribeDevice(reg, still = null) {
	const { publicKey } = await pb.send('/api/push/key', {});
	// beim Melden im Hintergrund: inzwischen ausgeschaltet oder abgemeldet, dann nicht wieder anmelden
	if (still && !still()) return;
	let sub = await reg.pushManager.getSubscription();
	if (sub && !sameKey(sub, publicKey)) {
		await sub.unsubscribe();
		sub = null;
	}
	sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
	await register(sub);
}

/** Schon zugestellte Mitteilungen schließen: Sie gehören dem bisherigen Konto (GEGEN-10). */
async function closeShown(reg) {
	try { for (const n of (await reg?.getNotifications?.()) || []) n.close(); } catch { /* nicht unterstützt */ }
}

export async function disablePush() {
	const reg = await navigator.serviceWorker?.getRegistration();
	const sub = await reg?.pushManager.getSubscription();
	const endpoint = sub?.endpoint || localStorage.getItem(DEVICE);
	try { if (endpoint) await pb.send('/api/push/unsubscribe', { method: 'POST', body: { endpoint } }); } catch { /* offline: Server räumt beim nächsten 410 auf */ }
	try { await sub?.unsubscribe(); } catch { /* bereits weg */ }
	localStorage.removeItem(DEVICE);
	localStorage.removeItem(LOST);
	await closeShown(reg);
}

/**
 * Kontowechsel ohne Abmelden (z. B. Anmeldung abgelaufen): Meldungen des alten Kontos stoppen.
 * Dessen Server-Eintrag lässt sich ohne seine Anmeldung nicht löschen; das beendete Abo meldet
 * beim nächsten Versand 410, dann räumt der Server ihn selbst weg.
 */
export async function releaseDevice() {
	// iPhone-App: Das Abo am Server gehört noch dem alten Konto; meldet sich hier ein anderes an, wandert es mit
	// (gleiche Geräteadresse), bis dahin stellt Apple nach dem Abmelden nichts mehr zu.
	if (isNative()) return Promise.all([cancelAllLocal(), dropRemote()]).catch(() => {});
	let reg;
	try { reg = await navigator.serviceWorker?.getRegistration(); await (await reg?.pushManager.getSubscription())?.unsubscribe(); } catch { /* kein Abo */ }
	try { localStorage.removeItem(DEVICE); localStorage.removeItem(LOST); } catch { /* gesperrt */ }
	await closeShown(reg);
}

// Das Abo geht bei jedem Öffnen der App und danach höchstens einmal am Tag an den Server, auch bei gleicher Adresse:
// So kommt ein Gerät zurück, dessen Abo der Server verloren hat, und ein geänderter Server-Schlüssel führt zu einem
// neuen Abo (`subscribeDevice` vergleicht ihn). Die iPhone-App macht dasselbe über `syncRemote`.
export const REPORT_EVERY_MS = 24 * 3600 * 1000;
let reportedAt = 0;
async function report(reg) {
	const before = reportedAt;
	reportedAt = Date.now(); // vor der Anfrage: `refreshPush` läuft oft mehrmals kurz hintereinander
	const known = localStorage.getItem(DEVICE);
	try { await subscribeDevice(reg, deviceEnabled); } catch (e) {
		reportedAt = before; // nächstes Mal
		// Neue Adresse (Browser hat das Abo erneuert) endgültig abgelehnt: Die alte liefert nichts mehr
		const now = await reg.pushManager.getSubscription();
		if (refused(e) && deviceEnabled() && now?.endpoint !== known) loseDevice();
	}
}
/** Nur für Tests: als wäre die App neu gestartet. */
export const forgetReport = () => { reportedAt = 0; };

/** Beim Start: Abo des Geräts mit dem Server abgleichen (z. B. nach Erneuerung durch den Browser). */
export async function refreshPush() {
	if (isNative()) {
		// erst am Server nachmelden: Der Plan am Gerät richtet sich danach, was der Server übernimmt
		if (localEnabled()) await syncRemote();
		return refreshLocalPlan();
	}
	if (!deviceEnabled() || pushSupport() !== 'ok' || permission() !== 'granted' || !pb.authStore.isValid) return;
	try {
		const reg = await navigator.serviceWorker.getRegistration();
		const sub = await reg?.pushManager.getSubscription();
		// Abo vom Browser verworfen (iOS u. a. nach unsichtbaren Meldungen), Erlaubnis besteht noch: neu abonnieren
		// statt still abzuschalten (Code-Review 23. 12. 2026, SW-06). Geht das nicht, gilt das Gerät als abgemeldet.
		if (!sub) {
			if (!reg) return; // Service Worker noch nicht angemeldet: beim nächsten Mal
			try {
				await subscribeDevice(reg);
			} catch (e) {
				// nur wenn es wirklich nicht geht (Erlaubnis weg, Server lehnt ab); sonst beim nächsten Start noch einmal
				if (refused(e)) loseDevice();
				return;
			}
		} else if (sub.endpoint !== localStorage.getItem(DEVICE) || Date.now() - reportedAt > REPORT_EVERY_MS) await report(reg);
		// Aufträge, die ohne Netz liegen blieben: nicht nur beim Ereignis „online“ nachholen (SW-14)
		flushPushQueue();
	} catch { /* nächster Versuch beim nächsten Start */ }
}

/** Testmitteilung an alle Geräte; ein Fehler, wenn sie dieses hier nicht erreicht (der Server erkennt es an der Adresse). */
export const sendTest = () => pb.send('/api/push/test', { method: 'POST', body: { endpoint: localStorage.getItem(DEVICE) || '' } });

// keepalive: Die Anfrage überlebt auch, wenn iOS die App direkt danach in den Hintergrund schickt.
const keepalive = (url, opts) => fetch(url, { ...opts, keepalive: true });

/** true = angekommen, 'net' = kein Netz (Warteschlange), false = anderer Fehler (still). */
function post(path, body) {
	return pb.send(path, { method: 'POST', body, requestKey: null, fetch: keepalive }).then(() => true, (e) => (e?.status ? false : 'net'));
}

// Warteschlange für Pausen- und Timer-Mitteilungen ohne Netz (L-E02, wie die Outbox): je ref ein Auftrag, ein neuer
// ersetzt den alten, ein Abbruch storniert. Bei Netz nachholen, wenn das Ende noch in der Zukunft liegt, sonst verwerfen.
// Kontodaten (beim Abmelden weg), damit kein Auftrag unter einem anderen Konto ankommt.
export const PUSH_QUEUE = 'tl-push-queue';
const readQueue = () => {
	try { const q = JSON.parse(localStorage.getItem(PUSH_QUEUE)); return q && typeof q === 'object' && !Array.isArray(q) ? q : {}; } catch { return {}; }
};
const writeQueue = (q) => {
	try { if (Object.keys(q).length) localStorage.setItem(PUSH_QUEUE, JSON.stringify(q)); else localStorage.removeItem(PUSH_QUEUE); } catch { /* voll */ }
};
/** Auftrag merken (`job.op` 'schedule' | 'cancel'); ein Abbruch mit `prefix` entfernt alle passenden. */
export function queuePush(job) {
	const q = readQueue();
	if (job.op === 'cancel') for (const k of Object.keys(q)) if (job.prefix ? k.startsWith(job.ref) : k === job.ref) delete q[k];
	q[job.ref] = job;
	writeQueue(q);
}
const dequeue = (ref, prefix = false) => {
	const q = readQueue();
	for (const k of Object.keys(q)) if (prefix ? k.startsWith(ref) : k === ref) delete q[k];
	writeQueue(q);
};
/** Wartende Aufträge senden: Mitteilungen nur, wenn ihr Ende noch kommt; ohne Netz bleiben sie. */
export async function flushPushQueue(now = Date.now()) {
	const q = readQueue();
	if (!Object.keys(q).length || !deviceEnabled() || !pb.authStore.isValid) return;
	for (const [ref, job] of Object.entries(q)) {
		if (job.op === 'schedule' && !(Date.parse(job.fireAt) > now)) { dequeue(ref); continue; }
		const r = job.op === 'cancel' ? await post('/api/push/cancel', { ref, prefix: !!job.prefix }) : await post('/api/push/schedule', { kind: job.kind, ref, fireAt: job.fireAt, title: job.title, body: job.body, url: job.url });
		if (r === 'net') return;
		const cur = readQueue();
		if (cur[ref] && JSON.stringify(cur[ref]) === JSON.stringify(job)) dequeue(ref);
	}
}
if (typeof window !== 'undefined') window.addEventListener('online', () => flushPushQueue());

/** kind: 'rest' | 'timer' | 'upload'; gleiche ref ersetzt einen offenen Job. */
export function schedulePush(kind, ref, fireAt, { title, body = '', url = '/' }) {
	const n = readNotify();
	if ((kind === 'upload' && !n.upload) || (kind !== 'upload' && !n.rest)) return;
	// iPhone-App: lokal am Gerät, ohne Server.
	if (isNative()) return localSchedule(ref, new Date(fireAt).getTime(), { title, body, url }).catch(() => {});
	if (!deviceEnabled() || !pb.authStore.isValid) return;
	const job = { op: 'schedule', kind, ref, fireAt: new Date(fireAt).toISOString(), title, body, url };
	dequeue(ref);
	return post('/api/push/schedule', { kind, ref, fireAt: job.fireAt, title, body, url }).then((r) => { if (r === 'net' && kind !== 'upload') queuePush(job); });
}

export function cancelPush(ref, prefix = false) {
	if (isNative()) return localCancel(ref, prefix).catch(() => {});
	if (!deviceEnabled() || !pb.authStore.isValid) return;
	dequeue(ref, prefix);
	return post('/api/push/cancel', { ref, prefix }).then((r) => { if (r === 'net') queuePush({ op: 'cancel', ref, prefix }); });
}

const HOUR = 3600 * 1000;
export const uploadRef = (startedAt) => `upload|${startedAt}`;

/** Erinnerung, falls die Einheit nach 12 Stunden noch nicht am Server ist. */
export function scheduleUploadCheck(startedAt, now = Date.now()) {
	const at = Math.max(new Date(startedAt).getTime() + 12 * HOUR, now + 3 * HOUR);
	return schedulePush('upload', uploadRef(startedAt), at, uploadMessage());
}
