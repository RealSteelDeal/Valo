// Laufende Schreibzugriffe am Server zählen (alles außer GET über den PocketBase-Client, auch Batch und
// Anmelden). Ein Neuladen oder vollständiger Seitenaufruf bräche sie ab, ohne Hinweis und ohne Rückgängig
// (appUpdate.js wartet deshalb). Rein: Der Client wird übergeben.

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
let lastWrite = 0;
// Das Konto selbst (Einstellungen, Tipps, Erfolge) steht in keinem Auswertungsstand. Verlauf
// schreibt solche Felder schon beim Öffnen; zählten sie mit, lüde „Einheiten“ den ganzen Verlauf ein zweites Mal.
const ACCOUNT = /^\/?api\/collections\/(users|_pb_users_auth_)\//;
/**
 * Zeitpunkt (`performance.now()`) des letzten beendeten Schreibzugriffs auf Daten der Auswertung in diesem Tab. `stats.js` lädt den Verlauf
 * nicht neu, solange seit seinem letzten Abruf nichts geschrieben wurde (Code-Review 23. 12. 2026, EINHEIT-06).
 */
export const lastWriteAt = () => lastWrite;

/** Hängt den Zähler an client.send. Liefert () => Anzahl laufender Schreibzugriffe. */
export function trackWrites(client) {
	let n = 0;
	lastWrite = now();
	const send = client.send.bind(client);
	client.send = async (path, options = {}) => {
		const write = String(options?.method || 'GET').toUpperCase() !== 'GET';
		if (write) n++;
		try {
			return await send(path, options);
		} finally {
			if (write) {
				n--;
				if (!ACCOUNT.test(path)) lastWrite = now(); // nach dem Ende: Ein Abruf, der während des Schreibens lief, gilt danach als alt
			}
		}
	};
	return () => n;
}
