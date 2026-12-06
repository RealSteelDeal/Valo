import PocketBase from 'pocketbase';
import { apiBase } from './platform.js';
import { trackWrites } from './writes.js';
import { guardSend } from './safeSend.js';

// Browser: gleiche Origin wie das Frontend (im Dev-Modus leitet Vite /api weiter). App: der Server.
export const pb = new PocketBase(apiBase());
pb.autoCancellation(false);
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
