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
 * fetch, das den Körper ganz liest, bevor es die Antwort weitergibt: Reißt er bei Status 2xx ab, scheitert der
 * Aufruf mit Status 0 (wie ohne Netz), statt dass das SDK `{}` daraus macht. Der empfangene Status bleibt am
 * Fehler (`reachedServer`): Ein Schreibzugriff ist dann am Server ausgeführt, nur die Antwort fehlt.
 * Fehlerstatus (ab 400) mit abgerissenem Körper wie bisher: Das SDK meldet den Status mit leeren Daten
 * (401 meldet ab, 400 bei doppelter client_id findet die Einheit).
 */
export function wholeBody(fetchFn = (url, init) => globalThis.fetch(url, init)) {
	return async (url, init) => {
		const res = await fetchFn(url, init);
		let text;
		try {
			text = await res.text();
		} catch (err) {
			if (res.status >= 400) {
				res.json = () => Promise.reject(err);
				return res;
			}
			throw lostBody(url, res.status, err);
		}
		res.json = async () => JSON.parse(text); // leerer Körper (z. B. 204): SyntaxError, das SDK nimmt {} wie bisher
		return res;
	};
}

function lostBody(url, status, cause) {
	const original = Object.assign(new Error('Antwort nicht ganz angekommen'), { bodyLost: true, status, cause });
	return new ClientResponseError({ url: String(url), status: 0, data: {}, isAbort: cause?.name === 'AbortError', originalError: original });
}

/**
 * true, wenn der Server mit 2xx geantwortet hat, der Körper aber nicht ankam (Fehler aus `wholeBody`).
 * Bei einem Schreibzugriff heißt das: am Server ausgeführt – nicht noch einmal anlegen.
 */
/**
 * Vorübergehender Fehler: keine Antwort, abgebrochen, Anmeldung, Zeitüberschreitung, zu viele Anfragen oder Server-
 * bzw. Wartungsfehler. Die Warteschlangen versuchen es später ohne Fehler am Eintrag noch einmal; alles andere ist eine
 * Abweisung (bleibt mit Fehler stehen, die nächsten Einträge gehen weiter).
 */
export const transientError = (e) => !e || e.status === 0 || e.isAbort || [401, 408, 429].includes(e.status) || e.status >= 500;

export function reachedServer(e) {
	const o = e?.originalError;
	return o?.bodyLost === true && o.status >= 200 && o.status < 300;
}

/** Keine Verbindung aus Sicht des Nutzers: kein Netz, Abbruch oder abgerissene Antwort (Status 0). */
export const noConnection = (e) => e?.status === 0 || e?.isAbort === true;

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

/**
 * Text für eine gescheiterte Anmeldung: Nur eine Ablehnung (400/401/403) liegt an E-Mail oder Passwort.
 * Ohne Verbindung bzw. mit abgerissener Antwort (Status 0) nicht die Zugangsdaten verdächtigen.
 */
export function loginError(e, online = true) {
	if (noConnection(e) || online === false) return 'Keine Verbindung – Anmeldung gerade nicht möglich. Mit Netz noch einmal versuchen.';
	if ([400, 401, 403].includes(e?.status)) return 'Anmeldung fehlgeschlagen. E-Mail und Passwort prüfen.';
	return 'Anmeldung gerade nicht möglich – in ein paar Minuten noch einmal versuchen.';
}

/**
 * Text für einen gescheiterten Schreibzugriff in den Einstellungen. Status 0 hat keinen Servertext (das SDK
 * meldet dann englisch „Something went wrong.“), deshalb vorher unterscheiden: kein Netz bzw. Antwort
 * abgerissen nach 2xx (ausgeführt, nur unklar, was zurückkam).
 */
export function actionError(e, offlineText = 'Keine Verbindung – mit Netz noch einmal versuchen.') {
	if (reachedServer(e)) return 'Die Antwort kam nicht ganz an – ob es geklappt hat, ist unklar. Mit Netz noch einmal versuchen.';
	if (noConnection(e)) return offlineText;
	return `Hat nicht geklappt: ${failReason(e)}`;
}

// Deutsche Texte des Servers: eigene Fehlercodes der Hooks (Tresor, Einwilligung, Fotos) und die eigenen Go-Routen
// (Push, Puls-Import, Konto, Einladungen). Alles andere kommt vom SDK bzw. von PocketBase auf Englisch („Something went
// wrong …“, „Failed to create record.“) und wird nach dem Status beschrieben (Korrektur A42).
const OWN_CODE = /^(vault|consent|photo)_/;
const OWN_ROUTE = /\/api\/(push|hr|account|invite|passkey|live)(\/|$|\?)/;

/** Deutscher Text des Servers (eigener Fehlercode bzw. eigene Route), sonst ''. */
export function ownServerText(e) {
	const data = e?.response?.data;
	if (data && typeof data === 'object') for (const v of Object.values(data)) if (OWN_CODE.test(v?.code || '') && v?.message) return v.message;
	return OWN_ROUTE.test(e?.url || '') ? e?.response?.message || '' : '';
}

/** Grund einer abgewiesenen Anfrage (Status ab 400) auf Deutsch, wie `uploadErrorText` in banner.js. */
export function serverReason(e) {
	const own = ownServerText(e);
	if (own) return own;
	const s = Number(e?.status) || 0;
	if (s === 401) return 'Anmeldung abgelaufen – bitte neu anmelden.';
	if (s === 403) return 'Mit deinem Konto geht das nicht. Stimmt das nicht, einmal ab- und wieder anmelden.';
	if (s === 404) return 'Nicht mehr vorhanden – bitte neu laden.';
	if (s === 429) return 'Gerade zu viele Anfragen – gleich noch einmal versuchen.';
	if (s >= 500) return 'Server gerade nicht erreichbar – in ein paar Minuten noch einmal versuchen.';
	return 'Der Server hat die Eingabe nicht angenommen. Angaben prüfen und noch einmal versuchen.';
}

/** Netzfehler des Browsers („Failed to fetch“, „Load failed“, „NetworkError …“) bzw. Abbruch, ohne Antwort des Servers. */
export const networkError = (e) => noConnection(e) || e?.name === 'AbortError' || (e?.name === 'TypeError' && /fetch|load failed|network/i.test(e?.message || ''));

export const NO_CONNECTION = 'Keine Verbindung – mit Netz noch einmal versuchen.';
export const NATIVE_MISSING = 'Diese App-Version kann das noch nicht – App aktualisieren.';
const UNKNOWN = 'Unerwarteter Fehler – bitte noch einmal versuchen.';

// Fehler der Laufzeit (Browser, SDK) haben englische Texte („Failed to execute 'structuredClone' …“, L-S03): eigene
// Fehler der App und der nativen Module sind schlichte `Error` mit deutschem Text.
const RUNTIME_ERRORS = ['TypeError', 'ClientResponseError', 'RangeError', 'ReferenceError', 'SyntaxError', 'DataCloneError', 'InvalidStateError', 'NotSupportedError', 'SecurityError', 'QuotaExceededError'];
const ownError = (e) => !!e?.message && !RUNTIME_ERRORS.includes(e.name) && !(typeof DOMException !== 'undefined' && e instanceof DOMException);

/**
 * Grund für eine Fehlermeldung (Prüfung A3, 13. 12. 2026): Antworten des Servers über `serverReason`, Netzfehler als
 * „Keine Verbindung“, eigene Fehler der App und der nativen Module mit ihrem (deutschen) Text. Nie ein roher,
 * englischer Text des Browsers oder SDK.
 */
export const failReason = (e) => {
	if (Number(e?.status) >= 400) return serverReason(e);
	if (networkError(e)) return NO_CONNECTION;
	// Capacitor: Das native Modul fehlt in diesem App-Stand bzw. auf diesem Gerät, die Meldung ist englisch (SW-16)
	if (e?.code === 'UNIMPLEMENTED' || e?.code === 'UNAVAILABLE') return NATIVE_MISSING;
	if (!ownError(e)) return UNKNOWN;
	return e.message;
};

/**
 * Fehlertext für einen gescheiterten Schritt (UX-Prüfung S19): was nicht passiert ist, warum und was jetzt hilft.
 * Nur ein echter Netzfehler heißt „Kein Netz“; Antworten des Servers und Programmfehler nennen ihren Grund
 * (`failReason`). `what` ohne Satzzeichen am Ende, z. B. „Wochenplan nicht gespeichert“.
 */
export function failedText(what, e) {
	if (reachedServer(e)) return 'Die Antwort kam nicht ganz an – ob es geklappt hat, ist unklar. Neu laden und prüfen.';
	if (networkError(e)) return `Keine Verbindung – ${what}. Mit Netz noch einmal versuchen.`;
	return `${what.charAt(0).toUpperCase()}${what.slice(1)}: ${failReason(e)}`;
}
