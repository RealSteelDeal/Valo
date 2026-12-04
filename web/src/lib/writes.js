// Laufende Schreibzugriffe am Server zählen (alles außer GET über den PocketBase-Client, auch Batch und
// Anmelden). Ein Neuladen oder vollständiger Seitenaufruf bräche sie ab, ohne Hinweis und ohne Rückgängig
// (appUpdate.js wartet deshalb). Rein: Der Client wird übergeben.

/** Hängt den Zähler an client.send. Liefert () => Anzahl laufender Schreibzugriffe. */
export function trackWrites(client) {
	let n = 0;
	const send = client.send.bind(client);
	client.send = async (path, options = {}) => {
		const write = String(options?.method || 'GET').toUpperCase() !== 'GET';
		if (write) n++;
		try {
			return await send(path, options);
		} finally {
			if (write) n--;
		}
	};
	return () => n;
}
