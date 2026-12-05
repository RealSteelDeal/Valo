import { ClientResponseError } from 'pocketbase';

// Antworten, die nicht ganz ankommen, sind Fehler (wie ohne Netz), keine leeren Daten.
// Das SDK fängt einen Fehler beim Lesen des Körpers ab und macht bei Status 2xx `{}` daraus: getList
// liefert dann eine leere Liste, getOne einen leeren Datensatz, authRefresh speichert eine leere Anmeldung.
// Das passiert, wenn die Seite verlassen oder neu geladen wird, während eine Antwort noch gelesen wird –
// die alte Seite schreibt danach noch in localStorage, und die schon geladene neue Seite übernimmt es
// (storage-Ereignis): abgemeldet bzw. ein Auswertungs-Cache ohne Einheiten. Rein: Der Client wird übergeben.

const AUTH_PATH = /\/auth-(refresh|with-password|with-oauth2|with-otp)$/;

/** true, wenn die Antwort eines Anmelde-Endpunkts eine Anmeldung trägt (Token und Datensatz mit id). */
export function validAuthData(data) {
	return typeof data?.token === 'string' && data.token !== '' && typeof data?.record?.id === 'string' && data.record.id !== '';
}

/**
 * fetch, das den Körper ganz liest, bevor es die Antwort weitergibt: Reißt er ab, scheitert der Aufruf
 * (das SDK meldet dann Status 0), statt dass das SDK `{}` daraus macht.
 */
export function wholeBody(fetchFn = (url, init) => globalThis.fetch(url, init)) {
	return async (url, init) => {
		const res = await fetchFn(url, init);
		const text = await res.text();
		res.json = async () => JSON.parse(text); // leerer Körper (z. B. 204): SyntaxError, das SDK nimmt {} wie bisher
		return res;
	};
}

/**
 * Hängt beides an client.send: Körper ganz lesen, und eine Anmelde-Antwort ohne Token ist ein Fehler
 * ohne Status (sonst überschriebe das SDK die gespeicherte Anmeldung mit einer leeren).
 */
export function guardSend(client) {
	const send = client.send.bind(client);
	client.send = async (path, options = {}) => {
		const data = await send(path, { ...options, fetch: wholeBody(options.fetch) });
		if (AUTH_PATH.test(String(path).split('?')[0]) && !validAuthData(data)) {
			throw new ClientResponseError({ url: String(path), status: 0, data: {}, originalError: new Error('Anmelde-Antwort ohne Token') });
		}
		return data;
	};
	return client;
}
