import PocketBase from 'pocketbase';
import { apiBase } from './platform.js';
import { trackWrites } from './writes.js';
import { guardSend } from './safeSend.js';

// Kontowechsel bzw. Abmelden in einem anderen Tab (Korrektur A12): Der AuthStore des SDK folgt dem storage-Ereignis,
// dieser Tab hielte aber Daten des vorigen Kontos im Speicher (laufende Einheit) und schriebe sie unter dem neuen zurück.
// Der Empfänger (Layout) lädt neu. Vor dem SDK registriert, damit `known` noch das bisherige Konto ist; ein
// aufgefrischtes Token desselben Kontos zählt nicht.
let otherTab = null;
/** Empfänger für einen Kontowechsel in einem anderen Tab: `fn(bisherige ID, neue ID)` ('' = abgemeldet). */
export function onOtherTabAccount(fn) {
	otherTab = fn;
}
// Zuletzt in diesem Tab bekanntes Konto: Der LocalAuthStore liest `record` bei jedem Zugriff aus dem Speicher und
// zeigte im storage-Ereignis schon das neue Konto.
let known = '';
if (typeof window !== 'undefined') {
	window.addEventListener('storage', (e) => {
		if (e.key !== 'pocketbase_auth' && e.key !== null) return;
		let next = '';
		try { next = JSON.parse(e.newValue ?? 'null')?.record?.id || ''; } catch { /* unlesbar = abgemeldet */ }
		if (next !== known) otherTab?.(known, next);
	});
}

// Browser: gleiche Origin wie das Frontend (im Dev-Modus leitet Vite /api weiter). App: der Server.
export const pb = new PocketBase(apiBase());
pb.autoCancellation(false);
known = pb.authStore.record?.id || '';
pb.authStore.onChange(() => (known = pb.authStore.record?.id || ''));
/** Laufende Schreibzugriffe (appUpdate.js lädt währenddessen nicht neu). */
export const pendingWrites = trackWrites(pb);
// Abgerissene Antworten (Seite wird verlassen) sind Fehler statt leerer Daten; meldet nicht ab, leert keinen Cache.
guardSend(pb);

// 401 leert die Anmeldung nicht mehr das SDK selbst, sondern `onAuthRejected` (F4, Konzept freunde.md 3.9 Punkt 5):
// Das SDK leerte `pb.authStore`, bevor die App fragen konnte, ob es das Konto noch gibt – ein anderswo gelöschtes Konto
// ließe dann seine Daten auf dem Gerät. Ohne eingetragenen Empfänger (Node-Tests) wie bisher: abmelden.
pb.enableAutoClearAuthStore = false;
let authRejected = (token) => {
	if (pb.authStore.token === token) pb.authStore.clear();
};
/** Empfänger für 401 einer Anfrage, die mit `token` angemeldet gestartet ist (Layout: `onAuthLost`). */
export function onAuthRejected(fn) {
	authRejected = fn;
}
const sendGuarded = pb.send.bind(pb);
pb.send = async (path, options) => {
	const token = pb.authStore.token;
	try {
		return await sendGuarded(path, options);
	} catch (e) {
		if (e?.status === 401 && token) authRejected(token, e);
		throw e;
	}
};
