// Konto in der App (Freunde-Paket F4, Konzept docs/konzepte/freunde.md 3.3, 3.4, 3.8, 3.9): Anmelden ohne fremde Daten
// zu übernehmen, Abmelden, Passwort ändern, Konto löschen und was ein Gerät tut, wenn seine Anmeldung nicht mehr gilt.
// Abmelden, Konto löschen und das Leeren nach einem gelöschten Konto teilen sich `leaveDevice` (Konzept 9 „Risiken“:
// Abmelden-Logik nicht doppelt bauen). Liest die laufende Einheit aus `tl-live` statt über live.svelte.js, damit das
// Modul ohne Svelte-Runes (Node-Tests) läuft.
import PocketBase, { BaseAuthStore } from 'pocketbase';
import { pb } from './pb.js';
import { apiBase, isNative } from './platform.js';
import { guardSend, noConnection, reachedServer, failReason } from './safeSend.js';
import { claimDevice, clearAccountData, accountCleared, deviceOwner, switchDecision, leaveOldAccount, hasAccountData } from './account.js';
import { flush, readOutbox } from './outbox.js';
import { flushActivities, pendingActivities } from './activityOutbox.js';
import { flushPhotosIfWaiting, countServerPhotos } from './photos.js';
import { pendingPhotoCountOrNull } from './photoQueue.js';
import { syncUserFields, pendingUserFields, localOnlyUserFields } from './userField.js';
import { stopRecording } from './hr.js';
import { deviceEnabled, disablePush, releaseDevice, refreshPush } from './push.js';
import { disableLocal, cancelAllLocal } from './localNotify.js';
import { dropRemote } from './apnsPush.js';
import { runDueDeletes } from './deleteWait.js';
import { pendingDeletes } from './deleteHidden.js';

/** Mindestlänge des Passworts (Migration `*_users_auth_hardening.js`, D13). */
export const PASSWORD_MIN = 10;

/** Startseite nach einem anderswo gelöschten Konto (Hinweis „Dieses Konto wurde gelöscht.“). */
export const GONE_URL = '/?konto=entfernt';

function liveSession() {
	try { return JSON.parse(localStorage.getItem('tl-live')); } catch { return null; }
}

/** Alles Wartende hochladen (Einheiten, Aktivitäten, Fotos, Kontofelder); Fehler halten nicht auf. */
export async function uploadAll({ leaving = false } = {}) {
	// Vorgemerkte Löschen zuerst; beim Abmelden auch innerhalb der 5 s Rückgängig, sonst bliebe der Eintrag am Server
	await runDueDeletes({ force: leaving }).catch(() => {});
	return Promise.all([flush(), flushActivities(), flushPhotosIfWaiting(), syncUserFields()].map((p) => Promise.resolve(p).catch(() => {})));
}

/** Was auf diesem Gerät noch nicht am Server ist. */
export async function devicePending() {
	const photos = await pendingPhotoCountOrNull();
	return {
		waiting: readOutbox().length,
		activities: pendingActivities(),
		photos: photos ?? 0,
		// Foto-Warteschlange nicht lesbar: als wartend behandeln (Rückfrage), nie als leer (KRYPT-04)
		photosUnknown: photos === null,
		running: !!liveSession(),
		unsent: pendingUserFields() > 0,
		// Löschen, die der Server noch nicht kennt: nach dem Abmelden bliebe der Eintrag dort stehen
		deletes: pendingDeletes(),
		// Pausengründe ohne Verschlüsselung (22. 12. 2026): gehen beim Abmelden verloren, laden aber nie von selbst hoch
		localOnly: localOnlyUserFields().length > 0
	};
}
export const hasPending = (p) => !!p && !!(p.waiting || p.activities || p.photos || p.photosUnknown || p.running || p.unsent || p.deletes || p.localOnly);

/**
 * Gerät verlassen: laufende Puls-Aufzeichnung beenden, Mitteilungen dieses Geräts abmelden, Kontodaten löschen
 * (samt `tl-vault` und `tl-photos`), Anmeldung vergessen. `server`: Push-Abo bzw. lokale Mitteilungen ganz ausschalten,
 * solange die Anmeldung noch gilt (Abmelden); sonst nur auf dem Gerät stoppen (Konto gelöscht – die Kaskade entfernt das
 * Abo am Server). `keepOwner` wie `clearAccountData`.
 */
export async function leaveDevice({ server = true, keepOwner = false } = {}) {
	if (liveSession()?.hr) await stopRecording().catch(() => {});
	if (server) {
		if (isNative()) await disableLocal().catch(() => {});
		else if (deviceEnabled()) await disablePush().catch(() => {});
	} else {
		await releaseDevice().catch(() => {});
	}
	clearAccountData({ keepOwner });
	pb.authStore.clear();
	await accountCleared();
}

/**
 * Abmelden (Einstellungen): erst hochladen; bleibt danach etwas auf dem Gerät, kommt es als Liste zurück (Rückfrage
 * „Trotzdem abmelden?“), sonst bzw. mit `force` ist das Gerät danach leer. Der Besitzer bleibt stehen, damit spät
 * zurückgeschriebene Daten bei der Anmeldung eines anderen Kontos gelöscht werden.
 */
export async function signOut({ force = false } = {}) {
	if (!force) {
		await uploadAll({ leaving: true });
		const p = await devicePending();
		if (hasPending(p)) return p;
	}
	await leaveDevice({ server: true, keepOwner: true });
	return null;
}

/** Gibt es das Konto noch? true/false, null = unbekannt (offline, Rate-Limit). */
export async function accountExists(id, client = pb) {
	try {
		const r = await client.send('/api/account/exists', { query: { id } });
		return typeof r?.exists === 'boolean' ? r.exists : null;
	} catch {
		return null;
	}
}

function helperClient() {
	const c = new PocketBase(apiBase(), new BaseAuthStore());
	c.autoCancellation(false);
	guardSend(c);
	return c;
}

/**
 * Anmelden mit einer Hilfsinstanz (Speicher-AuthStore, D24): Erst nach der Entscheidung über die lokalen Daten kommt
 * die Anmeldung in `pb.authStore`. Sonst liefen Upload (`flush`), Kontofelder und Puls-Abgleich schon unter dem neuen
 * Konto, während die Rückfrage offen ist, und Daten des vorigen Kontos landeten beim neuen.
 * Ergebnis `{ decision, commit }`; `commit()` löscht ggf. die Daten des vorigen Kontos und übernimmt die Anmeldung,
 * true = Konto gewechselt (dann neu laden). Bei `ask` ruft die Seite `commit` erst nach „Wartende Daten verwerfen“.
 * Fehler der Anmeldung werfen wie `authWithPassword`.
 */
export async function signIn(email, password, { client = helperClient(), ...opts } = {}) {
	return decideAuth(await client.collection('users').authWithPassword(email, password), opts);
}

/** Anmelden mit Passkey (W2): gleiche Entscheidung über die lokalen Daten wie `signIn`. */
export async function signInWithPasskey({ client = helperClient(), ...opts } = {}) {
	const { passkeyAuth } = await import('./passkey.js');
	return decideAuth(await passkeyAuth({ client }), opts);
}

/**
 * Passwort mit einem Code aus der Mail oder des Einladenden neu setzen (Freunde-Paket F7/F9, Konzept 3.5): `POST /api/account/reset`
 * antwortet wie die Anmeldung; danach dieselbe Entscheidung über die lokalen Daten wie `signIn` (D24), damit ein
 * Gerät mit Wartendem eines anderen Kontos nichts beim zurückgesetzten Konto ablegt. Das Passwort ist am Server schon
 * gesetzt, auch wenn die Seite danach „Abbrechen“ wählt. Fehler werfen wie `pb.send` (Texte über `resetError` in invite.js).
 */
export async function resetPassword({ email, code, password }, { client = helperClient(), ...opts } = {}) {
	const auth = await client.send('/api/account/reset', { method: 'POST', body: { email: String(email || '').trim(), code, password } });
	return decideAuth(auth, opts);
}

/** Code zum Zurücksetzen an die E-Mail des Kontos (F9). Die Antwort sagt nie, ob es das Konto gibt; Fehler über `emailError`. */
export const requestResetMail = (email, client = pb) => client.send('/api/account/reset/mail', { method: 'POST', body: { email: String(email || '').trim() } });

/**
 * Vor der Registrierung (Freunde F8, Konzept 3.2 Schritt 0, D24): Warten auf dem Gerät noch Daten eines anderen Kontos,
 * fragt die Seite, bevor `redeem` ein neues Konto anlegt (das neue Konto ist immer ein anderes). 'ask' | 'ok';
 * ein gelöschtes Vorgängerkonto zählt nicht (wie `switchDecision` 'discard').
 */
export async function registerPrecheck({ exists = accountExists, pending = devicePending } = {}) {
	const owner = deviceOwner();
	if (!owner || !hasPending(await pending())) return 'ok';
	return (await exists(owner)) === false ? 'ok' : 'ask';
}

/**
 * Konto mit Einladungscode anlegen (F8, `POST /api/invite/redeem`): Antwort wie die Anmeldung, danach dieselbe
 * Entscheidung über die lokalen Daten wie `signIn` (die Rückfrage stellt die Seite vorher über `registerPrecheck`).
 * Fehler werfen wie `pb.send` (Texte über `registerError` in invite.js).
 */
export async function registerAccount({ code, email, password, name, consent }, { client = helperClient(), ...opts } = {}) {
	const auth = await client.send('/api/invite/redeem', {
		method: 'POST',
		body: { code, email: String(email || '').trim(), password, name: String(name || '').trim(), consent }
	});
	return decideAuth(auth, opts);
}

async function decideAuth(auth, { exists = accountExists, pending = devicePending, replan = refreshPush } = {}) {
	const uid = auth.record.id;
	const owner = deviceOwner();
	const waiting = !!owner && owner !== uid && hasPending(await pending());
	const gone = waiting ? (await exists(owner)) === false : null;
	const decision = switchDecision({ owner, uid, waiting, gone });
	const commit = async () => {
		const switched = claimDevice(uid);
		// Erst die Daten des vorigen Kontos ganz weg (IndexedDB löscht asynchron), dann anmelden: Sonst fände ein Upload
		// beim Anmelden noch dessen wartende Fotos.
		if (switched) await Promise.all([leaveOldAccount({ stopHr: stopRecording, release: releaseDevice }), accountCleared()]);
		pb.authStore.save(auth.token, auth.record);
		// Gleiches Konto: Die Seite lädt nicht neu. Nach einer 401 sind lokale Mitteilungen storniert (`onAuthLost`) –
		// hier neu planen bzw. das Push-Abo abgleichen, sonst kämen bis zum nächsten Kaltstart keine Erinnerungen.
		if (!switched) Promise.resolve().then(replan).catch(() => {});
		return switched;
	};
	return { decision, commit };
}

/**
 * Login-Passwort prüfen, ohne die Anmeldung dieses Geräts anzufassen (Hilfsinstanz mit Speicher-AuthStore): Rückfrage
 * „Verschlüsselte Angaben zurücksetzen“ (freunde-e2e.md 7.7 c). Wirft wie `authWithPassword` (400 = falsch, 429 =
 * Grenze `*:auth` des Servers).
 */
export async function checkPassword(email, password, { client = helperClient() } = {}) {
	await client.collection('users').authWithPassword(email, password);
	return true;
}

// Während Passwort ändern: Ein gleichzeitig laufendes `authRefresh` mit dem alten Token endet mit 401, darf das Gerät
// aber nicht abmelden (Konzept 9 „Re-Auth-Wettlauf“).
let reauth = 0;
export const reauthRunning = () => reauth > 0;
// Während „Konto löschen“ entscheidet `deleteAccount` selbst über eine 401 (sonst leerten zwei Wege gleichzeitig).
let deleting = 0;

/**
 * Passwort ändern (3.4): vorher hochladen (ein anderes Gerät verliert nichts, das hier wartet), dann ändern und sofort
 * mit dem neuen Passwort anmelden, damit dieses Gerät angemeldet bleibt. PocketBase macht alle anderen Anmeldungen
 * ungültig. Ergebnis 'ok' bzw. 'relogin' (geändert, aber die neue Anmeldung kam nicht zustande).
 */
export async function changePassword({ oldPassword, password }) {
	const rec = pb.authStore.record;
	await uploadAll();
	reauth++;
	try {
		await pb.collection('users').update(rec.id, { oldPassword, password, passwordConfirm: password });
		try {
			await pb.collection('users').authWithPassword(rec.email, password);
			return 'ok';
		} catch {
			return 'relogin';
		}
	} finally {
		reauth--;
	}
}

/**
 * Längenfehler des neuen Passworts nach dem Code von PocketBase (Korrektur A24): zu kurz, über 71 Zeichen bzw. über die
 * 72 Bytes von bcrypt (Umlaute zählen doppelt; PocketBase meldet das als `validation_invalid_value`).
 */
export function passwordLengthText(code) {
	if (code === 'validation_max_text_constraint') return 'Höchstens 71 Zeichen.';
	if (code === 'validation_invalid_value') return 'Zu lang – Umlaute und Sonderzeichen zählen dabei mehrfach.';
	return `Mindestens ${PASSWORD_MIN} Zeichen.`;
}

/** Fehler beim Passwort ändern bzw. Konto löschen → { field, text } (field: 'old' | 'new' | null). */
export function accountError(e) {
	const data = e?.response?.data || e?.data?.data || {};
	if (noConnection(e)) return { field: null, text: 'Keine Verbindung – mit Netz noch einmal versuchen.' };
	if (e?.status === 429) return { field: null, text: e?.response?.message || 'Zu viele Versuche – in 10 Minuten noch einmal versuchen.' };
	if (data.oldPassword || data.password?.code === 'account_password') return { field: 'old', text: 'Das Passwort stimmt nicht.' };
	if (data.password) return { field: 'new', text: passwordLengthText(data.password.code) };
	return { field: null, text: `Hat nicht geklappt: ${failReason(e)}` };
}

/** Startseite, wenn die Adresse wohl schon geändert ist, die neue Anmeldung hier aber nicht ankam. */
export const EMAIL_RELOGIN_URL = '/?konto=email';
export const EMAIL_RELOGIN = 'Melde dich mit deiner neuen E-Mail-Adresse an. Geht das nicht, gilt noch die bisherige.';
// Verbindung beim Bestätigen weg: Ob der Server schon umgestellt hat, ist offen. Endet die Anmeldung danach mit 401, soll
// der Login es erklären (nur bis zum Neuladen gemerkt).
let emailUnsure = false;
export const emailChangeUnsure = () => emailUnsure;

const readPending = (r) => (r?.email && r?.expires ? { email: r.email, expires: r.expires } : null);
/** Offener Wechsel der E-Mail, der noch gilt. */
export const emailPending = (p, now = Date.now()) => !!p && new Date(p.expires).getTime() > now;

/** Offener Wechsel am Server ({ email, expires }), null = keiner bzw. nicht erreichbar. */
export async function loadEmailChange(client = pb) {
	try { return readPending(await client.send('/api/account/email', { method: 'GET' })); } catch { return null; }
}

/** E-Mail ändern, Schritt 1 (F9): Der Server prüft das Passwort und schickt einen Code an die neue Adresse. */
export async function requestEmailChange({ email, password }, client = pb) {
	return readPending(await client.send('/api/account/email', { method: 'POST', body: { email: String(email || '').trim(), password } }));
}

/**
 * E-Mail ändern, Schritt 2: vorher hochladen wie beim Passwort. Die Antwort ist wie die Anmeldung, dieses Gerät bleibt
 * angemeldet, alle anderen nicht. Ergebnis 'ok' bzw. 'relogin': Die Antwort riss ab, oder die Anmeldung gilt schon nicht
 * mehr (zweiter Versuch nach einer verlorenen Antwort).
 */
export async function confirmEmailChange(code) {
	await uploadAll();
	reauth++;
	try {
		const r = await pb.send('/api/account/email/confirm', { method: 'POST', body: { code } });
		pb.authStore.save(r.token, r.record);
		emailUnsure = false;
		return 'ok';
	} catch (e) {
		emailUnsure = noConnection(e);
		if (reachedServer(e) || e?.status === 401) return 'relogin';
		throw e;
	} finally {
		reauth--;
	}
}

/** Fehler beim E-Mail ändern → { field: 'email' | 'password' | 'code' | null, text, gone? } (gone: neuer Code nötig). */
export function emailError(e) {
	if (noConnection(e)) return { field: null, text: 'Keine Verbindung – mit Netz noch einmal versuchen.' };
	const data = e?.response?.data || {};
	for (const field of ['email', 'password', 'code']) {
		if (data[field]?.message) return { field, text: data[field].message, ...(data[field].code === 'email_code_gone' ? { gone: true } : {}) };
	}
	return { field: null, text: data.mail?.message || (e?.status === 429 && e.response?.message) || `Hat nicht geklappt: ${failReason(e)}` };
}

/**
 * Konto löschen (3.9): Server löscht alles in einer Transaktion; danach dieses Gerät wie Abmelden ohne Hochladen leeren
 * (inkl. `tl-vault`, `tl-photos`). Der Besitzer (die ID des gelöschten Kontos) bleibt wie beim Abmelden stehen: Was
 * eine noch laufende Anfrage danach zurückschreibt, löscht die nächste Anmeldung (dann ohne Rückfrage, weil `exists`
 * false meldet). Das Push-Abo am Server ist mit dem Konto weg, hier nur noch lokal beenden.
 * Kam die Antwort nicht an (abgerissen, Netz weg nach dem Commit) bzw. gilt die Anmeldung nicht mehr (401, z. B. beim
 * zweiten Versuch), entscheidet `exists`: Ist das Konto weg, wird das Gerät geleert wie nach Erfolg; sonst der Fehler.
 */
export async function deleteAccount(password, { exists = accountExists } = {}) {
	const token = pb.authStore.token;
	const uid = pb.authStore.record?.id;
	let err = null;
	deleting++;
	try {
		await pb.send('/api/account/delete', { method: 'POST', body: { password } });
	} catch (e) {
		err = e;
	} finally {
		deleting--;
	}
	if (err) {
		const unsure = reachedServer(err) || noConnection(err) || err?.status === 401;
		const known = unsure && uid ? await exists(uid) : null;
		if (known !== false) {
			// 401 bei einem bestehenden Konto: Anmeldung abgelaufen – abmelden wie jede andere 401 (Daten bleiben)
			if (err?.status === 401) await onAuthLost(token, { exists: async () => known });
			throw err;
		}
	}
	await leaveDevice({ server: false, keepOwner: true });
}

/** Anmeldung dieses Geräts beenden, Daten bleiben für den Upload nach der nächsten Anmeldung. */
export async function endLogin() {
	pb.authStore.clear();
	// iPhone-App: auch die Mitteilungen des Servers enden hier (bei Apple abmelden, Schlüssel des Geräts verwerfen); das
	// Abo am Server lässt sich ohne Anmeldung nicht löschen, zeigt aber so nichts Lesbares mehr
	if (isNative()) await Promise.all([cancelAllLocal(), dropRemote()]).catch(() => {});
}

/**
 * Anmeldung gilt nicht mehr (401 beim Auffrischen, 3.9 Punkt 5). `token` = Token beim Start der Anfrage: Hat sich die
 * Anmeldung seither geändert (neu angemeldet, Passwort hier geändert), bleibt alles, wie es ist. Sonst: abmelden, geplante
 * lokale Mitteilungen stornieren (werden nach der nächsten Anmeldung neu geplant) und fragen, ob es das Konto noch gibt.
 * Gelöscht → Kontodaten dieses Geräts ohne Rückfrage entfernen ('deleted'); gibt es das Konto noch oder ist es unbekannt,
 * bleiben die Daten für den Upload nach der nächsten Anmeldung ('expired').
 */
export async function onAuthLost(token, { exists = accountExists } = {}) {
	if (reauthRunning() || deleting || pb.authStore.token !== token) return 'skip';
	const uid = pb.authStore.record?.id;
	await endLogin();
	if (!uid || (await exists(uid)) !== false) return 'expired';
	await leaveDevice({ server: false, keepOwner: true });
	return 'deleted';
}

/**
 * Anmeldung auffrischen; 401 → `onAuthLost`. Ergebnis wie `onAuthLost`, sonst 'ok' bzw. 'offline'. Über eine
 * Hilfsinstanz: Das SDK leert bei 401 sonst selbst `pb.authStore` – dann wüsste `onAuthLost` nicht mehr, welches Konto
 * gemeint war, und eine späte 401-Antwort mit dem alten Token löschte die neue Anmeldung nach „Passwort ändern“.
 * Übernommen wird die Antwort nur, solange in `pb` noch dieselbe Anmeldung steht.
 */
export function refreshAuth({ client, exists = accountExists } = {}) {
	const token = pb.authStore.token;
	// Layout und Seite frischen beim Kaltstart gleichzeitig auf: eine Anfrage, ein Ergebnis für beide
	if (!client && refreshing?.token === token) return refreshing.p;
	const p = doRefresh(token, client || helperClient(), exists);
	if (!client) {
		refreshing = { token, p };
		p.finally(() => { if (refreshing?.p === p) refreshing = null; });
	}
	return p;
}
let refreshing = null;
async function doRefresh(token, client, exists) {
	client.authStore.save(token, pb.authStore.record);
	try {
		const r = await client.collection('users').authRefresh();
		if (pb.authStore.token === token && !reauthRunning()) pb.authStore.save(r.token, r.record);
		return 'ok';
	} catch (e) {
		return e?.status === 401 ? onAuthLost(token, { exists }) : 'offline';
	}
}

/** Für Seiten: auffrischen und bei einem anderswo gelöschten Konto zur Startseite mit Hinweis. */
export async function refreshAuthOrLeave() {
	const r = await refreshAuth();
	if (r === 'deleted') location.replace(GONE_URL);
	return r;
}

/**
 * Beim Start ohne Anmeldung (mit Netz): Liegen noch Kontodaten auf dem Gerät (z. B. nach einer 401, bei der das Konto
 * noch bestand, oder aus einem älteren App-Stand, in dem das SDK die Anmeldung selbst geleert hat), fragen, ob es das
 * Konto noch gibt. Gelöscht → Gerät leeren wie nach `onAuthLost` ('deleted'); sonst bleibt alles für den Upload nach
 * der nächsten Anmeldung. 'none' = nichts zu prüfen.
 */
export async function leaveIfGone({ exists = accountExists } = {}) {
	const owner = deviceOwner();
	if (pb.authStore.isValid || deleting || !owner || !hasAccountData()) return 'none';
	if ((await exists(owner)) !== false || pb.authStore.isValid) return 'kept';
	await leaveDevice({ server: false, keepOwner: true });
	return 'deleted';
}

const many = (n, one, more) => `${n.toLocaleString('de-AT')} ${n === 1 ? one : more}`;

/**
 * Rückfrage „Konto löschen?“ konkret mit Zahlen (3.9 Punkt 1). Unbekannte Werte (null) ohne Zahl, Nullen fallen weg;
 * Körperdaten auf einem gesperrten Gerät ohne Anzahl (`body` = null), ebenso das Trainingsprofil (`coach` = null).
 */
export function deleteLines({ sessions = null, routines = 0, exercises = 0, activities = 0, body = 0, photos = 0, coach = false } = {}) {
	// null = unbekannt (Abfrage gescheitert bzw. Gerät gesperrt): Zeile ohne Zahl, damit nichts unterschlagen wird
	return [
		sessions == null ? 'alle Einheiten' : sessions ? many(sessions, 'Einheit', 'Einheiten') : '',
		routines ? many(routines, 'Routine', 'Routinen') : '',
		exercises ? many(exercises, 'eigene Übung', 'eigene Übungen') : '',
		activities == null ? 'sonstige Aktivitäten' : activities ? many(activities, 'sonstige Aktivität', 'sonstige Aktivitäten') : '',
		body == null ? 'Körperdaten' : body ? `Körperdaten (${many(body, 'Eintrag', 'Einträge')})` : '',
		photos == null ? 'Fortschrittsfotos' : photos ? many(photos, 'Fortschrittsfoto', 'Fortschrittsfotos') : '',
		coach == null || coach ? 'Trainingsprofil' : '',
		'Einstellungen und Einwilligungen am Konto'
	].filter(Boolean);
}

/** Zahlen für `deleteLines` vom Server (Einheiten, Aktivitäten, Fotos) und aus dem Katalog; Fehler → unbekannt. */
export async function deleteCounts({ catalog, body, coach }) {
	const total = (c, filter) => pb.collection(c).getList(1, 1, { fields: 'id', ...(filter ? { filter } : {}) }).then((r) => r.totalItems).catch(() => null);
	const [sessions, activities, photos] = await Promise.all([
		pb.send('/api/account/export', { query: { count: 1 } }).then((r) => r?.sessions ?? null).catch(() => null),
		total('activities'),
		countServerPhotos().catch(() => null)
	]);
	const uid = pb.authStore.record?.id;
	const own = (x) => x.user === uid && !x.archived;
	return {
		sessions,
		routines: (catalog?.templates || []).filter(own).length,
		exercises: (catalog?.exercises || []).filter(own).length,
		activities,
		body,
		photos,
		coach
	};
}
