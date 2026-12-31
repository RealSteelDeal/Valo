// Hinweisleiste der App (Redesign R7, Designkonzept 11.4 „Offline-Banner“ und 11.9 „Update-Hinweis“; rein): eine Leiste
// unten über der Tab-Leiste (F6 c, `offlinePlacement`), immer nur ein Zustand, nie blockierend, `role=status`.
// Vorrang: offline > wieder online (2 s) > Upload fehlgeschlagen (mit „Erneut versuchen“) > neue Version (mit „Neu laden“).
// Seit C1 (16. 12. 2026) trägt die Komponente alle unteren Leisten nach Muster M-07 (`bottomBars` in priority.js):
// „Hochladen“ (L-S20, `uploadBar`: solange Einheiten warten, ersetzt dann die Kopfzeile auf Start und den Zustand
// „Upload fehlgeschlagen“ dieser Leiste) und „Einheit läuft“ (L-S05, `liveBar`, nicht auf Start).

/** „Wieder online“ steht so lange und verschwindet dann von selbst (Designkonzept 11.4). */
export const BACK_ONLINE_MS = 2000;

/**
 * Welcher Zustand die Leiste zeigt, sonst null.
 * st: { online, back (gerade wieder online), failed (Upload mit Fehler am Server), update (neue Version wartet),
 *       running (laufende Einheit: dann nie der Update-Hinweis), native (iPhone-App: Updates über TestFlight) }
 */
export function bannerKind({ online = true, back = false, failed = false, update = false, running = false, native = false } = {}) {
	if (!online) return 'offline';
	if (back) return 'online';
	if (failed) return 'failed';
	if (update && !running && !native) return 'update';
	return null;
}

/**
 * Text der Leiste je Zustand. Offline nur „Kein Netz“: Wartendes zeigt die Leiste als Liste bzw. der Tab-Zähler, was
 * ohne Netz nicht geht, sagt die Seite am Knopf (K30: kein Versprechen, wo nichts wartet).
 */
export function bannerText(kind) {
	if (kind === 'offline') return 'Kein Netz';
	if (kind === 'online') return 'Netz ist wieder da';
	if (kind === 'failed') return 'Hochladen hat nicht geklappt';
	if (kind === 'update') return 'Neue Version bereit';
	return '';
}

/**
 * Deutscher Grund unter „Hochladen hat nicht geklappt“ nach dem HTTP-Status (`errorStatus` am Outbox-Eintrag). Der
 * Fehlertext selbst kommt vom PocketBase-SDK bzw. Server und ist meist englisch, deshalb nie roh zeigen.
 * Ohne Status (Eintrag eines älteren Stands, Fehler ohne HTTP-Antwort): allgemeiner Satz.
 * `code` 'exercise' (`errorCode`): Der Server wurde gar nicht gefragt, weil der Katalog eine Übung der Einheit nicht kennt.
 */
export function uploadErrorText(status, code = '') {
	const s = Number(status) || 0;
	if (code === 'exercise') return 'Eine Übung der Einheit kennt die App hier nicht. Im Verlauf öffnen und die Übung tauschen.';
	if (s === 401) return 'Anmeldung abgelaufen – bitte neu anmelden.';
	if (s === 429) return 'Gerade zu viele Anfragen – gleich noch einmal versuchen.';
	if (s >= 500) return 'Server gerade nicht erreichbar – in ein paar Minuten noch einmal versuchen.';
	if (s >= 400) return 'Der Server hat die Einheit nicht angenommen. Im Verlauf öffnen und neu speichern.';
	return 'Mit Netz noch einmal versuchen.';
}

/** Kurz für die Leiste „Hochladen“ (K-032): „noch einmal versuchen“ steht dort schon am Knopf. */
export function uploadErrorShort(status, code = '') {
	const s = Number(status) || 0;
	if (code !== 'exercise' && s === 429) return 'Gerade zu viele Anfragen.';
	if (code !== 'exercise' && s >= 500) return 'Server nicht erreichbar.';
	if (code !== 'exercise' && !s) return 'Keine Verbindung.';
	return uploadErrorText(status, code);
}

/**
 * „Neu laden“ von Hand: was davor noch fertig werden muss (Grund aus `reloadBlocker` in appUpdate.js), sonst ''.
 * Ein offenes Sheet, ein Fokus oder ein Rückgängig-Hinweis halten das ausdrückliche Neuladen nicht auf.
 */
export function reloadWait(blocker) {
	if (blocker === 'uploading' || blocker === 'saving') return 'Einen Moment – es wird noch gespeichert.';
	if (blocker === 'unsaved') return 'Erst die Eingabe speichern oder verwerfen.';
	if (blocker === 'running') return 'Neu geladen wird nach der Einheit.';
	return '';
}

const clock = (sec) => {
	sec = Math.max(0, Math.floor(sec));
	const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60;
	return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
};
const hhmm = (t) => new Date(t).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });

/**
 * Leiste „Einheit läuft“ (L-S05) aus `live.s`: { text, time, mode: 'run' | 'rest' | 'over' | 'ended', kind }.
 * Pause läuft: „Pause 0:45“ statt der Gesamtzeit; Pause vorbei (M-02): „Pause vorbei · seit 0:12“, bis die Einheit
 * offen ist. Beendet, aber nicht gespeichert: „Einheit abschließen“.
 */
export function liveBar(s, now = Date.now()) {
	if (!s) return null;
	const name = String(s.plan?.name || '').split(' · ')[0];
	const kind = s.plan?.kind === 'ausdauer' ? 'ausdauer' : 'kraft';
	if (s.ended) return { text: `Einheit abschließen${name ? ` · ${name}` : ''}`, time: '', mode: 'ended', kind };
	const text = `Einheit läuft${name ? ` · ${name}` : ''}`;
	const until = Number(s.rest?.until);
	if (until > 0) {
		if (until > now) return { text, time: `Pause ${clock((until - now) / 1000)}`, mode: 'rest', kind };
		return { text: 'Pause vorbei', time: `seit ${clock((now - until) / 1000)}`, mode: 'over', kind };
	}
	const c = s.clock || { acc: 0, since: null };
	const sec = (Number(c.acc) || 0) + (c.since ? (now - c.since) / 1000 : 0);
	return { text, time: clock(sec), mode: 'run', kind };
}

/**
 * Leiste „Hochladen“ (L-S20), solange Einheiten warten: { text, sub, action: 'retry' | 'relogin', busy }.
 * count = wartende Einheiten, status = HTTP-Status des Fehlers (`errorStatus`), code = Grund der App (`errorCode`), trying = Versuch läuft,
 * failedAt = Zeitpunkt des letzten erfolglosen Versuchs von Hand.
 */
export function uploadBar({ count = 0, online = true, status = 0, code = '', failed = false, trying = false, failedAt = 0 } = {}) {
	if (!count) return null;
	const n = count === 1 ? '1 Einheit wartet' : `${count} Einheiten warten`;
	const open = count === 1 ? '1 Einheit nicht hochgeladen' : `${count} Einheiten nicht hochgeladen`;
	if (status === 401) return { text: `Anmeldung abgelaufen · ${n}`, sub: '', action: 'relogin', busy: false };
	if (trying) return { text: `${n} aufs Hochladen`, sub: '', action: 'retry', busy: true };
	if (!online) return { text: `${n} aufs Hochladen`, sub: 'Lädt mit Netz von selbst.', action: null, busy: false };
	if (failedAt) return { text: open, sub: `Versuch um ${hhmm(failedAt)}: ${uploadErrorShort(status, code)}`, action: 'retry', busy: false };
	if (failed) return { text: open, sub: uploadErrorShort(status, code), action: 'retry', busy: false };
	return { text: `${n} aufs Hochladen`, sub: '', action: 'retry', busy: false };
}
