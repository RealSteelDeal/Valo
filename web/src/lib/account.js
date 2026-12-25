// Lokale Daten (localStorage „tl-*“) gehören einem Konto. Meldet sich ein anderes Konto an, wird
// alles Kontobezogene gelöscht, sonst sähe es fremde Daten und lüde fremde Einheiten hoch.
// Gerätebezogene Einstellungen (gekoppelter Pulsgurt, Health-, Mitteilungs- und Ton-Schalter, Darstellung) bleiben.
// Kontodaten ist auch der Schlüssel der Ende-zu-Ende-Verschlüsselung (IndexedDB `tl-vault`, Konzept freunde-e2e.md 5.5, 7.10):
// Abmelden und Kontowechsel löschen ihn mit (`clearVault`); `vaultCleared()` wartet darauf. Ebenso die Warteschlange der
// Fortschrittsfotos (IndexedDB `tl-photos`, P4-6, koerper-p4.md 3.4.1): `clearPhotoQueue`, `accountCleared()` wartet
// auf beides.
import { isNative } from './platform.js';
import { forgetVaultKey } from './vaultKey.js';
import { clearPhotoQueue } from './photoQueue.js';

const OWNER = 'tl-owner';
// Gerätedaten: bleiben beim Abmelden und Kontowechsel (Pulsgurt, Schalter, Ton, Darstellung samt Farb-Cache ab R5).
export const DEVICE_KEYS = new Set([OWNER, 'tl-hr-device', 'tl-health', 'tl-local-notify', 'tl-sound', 'tl-sound-warn', 'tl-voice-last', 'tl-photo-turn', 'tl-push-offer', 'tl-speech', 'tl-appearance', 'tl-appearance-css', 'tl-list-view', 'tl-ex-view', 'tl-list-routine', 'tl-device-setup', 'tl-vol-dumbbell', 'tl-zone', 'tl-live-activity', 'tl-live-activity-hr']);

function storage() {
	try { return globalThis.localStorage ?? null; } catch { return null; }
}

/**
 * Löscht alle kontobezogenen Einträge; gibt die Anzahl zurück. Beim Abmelden bleibt der Besitzer
 * stehen (keepOwner): Schreibt ein noch laufender Upload danach etwas zurück, gehört es weiter dem
 * alten Konto und wird bei der Anmeldung eines anderen gelöscht.
 */
export function clearAccountData({ keepOwner = false } = {}) {
	clearVault();
	clearPhotos();
	clearNative();
	const ls = storage();
	if (!ls) return 0;
	const keys = [];
	for (let i = 0; i < ls.length; i++) {
		const k = ls.key(i);
		if (k?.startsWith('tl-') && !DEVICE_KEYS.has(k)) keys.push(k);
	}
	keys.forEach((k) => ls.removeItem(k));
	if (!keepOwner) ls.removeItem(OWNER);
	return keys.length;
}

let vaultClearing = null;
/**
 * Schlüssel der Verschlüsselung vergessen und `tl-vault` löschen (Teil von `clearAccountData`). Ergebnis `false`, wenn
 * ein anderer Tab das Löschen der Datenbank blockiert; die Schlüssel darin sind dann trotzdem schon weg (vault.js).
 */
export function clearVault() {
	const p = forgetVaultKey().catch(() => false);
	vaultClearing = p;
	p.finally(() => {
		if (vaultClearing === p) vaultClearing = null;
	});
	return p;
}

let nativeClearing = null;
/**
 * iPhone-App (Teil von `clearAccountData`): Das Widget „Valo heute“ zeigt nach dem Abmelden nichts vom alten Konto
 * mehr, eine übrig gebliebene Live-Aktivität endet. Im Browser ohne Wirkung (die Module laden dort gar nicht).
 */
export function clearNative() {
	if (!isNative() && !globalThis.__tlWidget && !globalThis.__tlLiveActivity) return Promise.resolve(true);
	const p = Promise.all([
		import('./widgetData.js').then((m) => m.clearWidget()),
		import('./liveActivity.js').then((m) => m.endLiveActivity())
	]).then(() => true, () => false);
	nativeClearing = p;
	p.finally(() => {
		if (nativeClearing === p) nativeClearing = null;
	});
	return p;
}

/** Vor dem Neuladen nach Abmelden bzw. Kontowechsel: wartet, bis `tl-vault` gelöscht ist (höchstens ~2 s, vault.js). */
export const vaultCleared = () => vaultClearing ?? Promise.resolve(true);

let photosClearing = null;
/** Warteschlange der Fortschrittsfotos löschen (Teil von `clearAccountData`); `false`, wenn ein anderer Tab blockiert. */
export function clearPhotos() {
	const p = clearPhotoQueue().catch(() => false);
	photosClearing = p;
	p.finally(() => {
		if (photosClearing === p) photosClearing = null;
	});
	return p;
}
/** Vor dem Neuladen nach Abmelden bzw. Kontowechsel: wartet auf `tl-vault` und `tl-photos` (je höchstens ~2 s). */
export const accountCleared = () => Promise.all([vaultCleared(), photosClearing ?? Promise.resolve(true), nativeClearing ?? Promise.resolve(true)]).then(([v, p]) => v && p);

/** Liegen noch Kontodaten (`tl-*` außer Gerätedaten) in localStorage? */
export function hasAccountData() {
	const ls = storage();
	if (!ls) return false;
	for (let i = 0; i < ls.length; i++) {
		const k = ls.key(i);
		if (k?.startsWith('tl-') && !DEVICE_KEYS.has(k)) return true;
	}
	return false;
}

/** Konto, dem die lokalen Daten gehören (`tl-owner`), sonst null. */
export function deviceOwner() {
	try { return storage()?.getItem(OWNER) || null; } catch { return null; }
}

/**
 * Anmelden auf einem Gerät mit Daten (Konzept freunde.md 3.3, D24): Was passiert mit den lokalen Daten, bevor die
 * Anmeldung in `pb.authStore` landet? `waiting` = noch nicht hochgeladene Daten des bisherigen Besitzers, `gone` = das
 * Konto des Besitzers gibt es nicht mehr (`/api/account/exists` meldet false; null = unbekannt).
 * - `same`: gleiches Konto oder Gerät ohne Besitzer, nichts wird gelöscht
 * - `switch`: anderes Konto ohne Wartendes, dessen Daten werden gelöscht (wie bisher)
 * - `discard`: anderes Konto, Wartendes gehört einem gelöschten Konto (hochladen geht nicht mehr): ohne Rückfrage löschen
 * - `ask`: anderes Konto mit Wartendem, Rückfrage „Abbrechen“ / „Wartende Daten verwerfen“
 */
export function switchDecision({ owner, uid, waiting = false, gone = null }) {
	if (!owner || owner === uid) return 'same';
	if (!waiting) return 'switch';
	return gone === true ? 'discard' : 'ask';
}

/** Nach dem Anmelden: true, wenn Daten eines anderen Kontos entfernt wurden (dann neu laden). */
export function claimDevice(uid) {
	const ls = storage();
	if (!ls || !uid) return false;
	const owner = ls.getItem(OWNER);
	const switched = !!owner && owner !== uid;
	if (switched) clearAccountData();
	ls.setItem(OWNER, uid);
	return switched;
}

/**
 * Kontowechsel ohne Abmelden (claimDevice meldet true): erst eine laufende Puls-Aufzeichnung beenden –
 * ihre Werte gehören dem alten Konto, dessen laufende Einheit schon gelöscht ist –, dann das Gerät
 * (Web Push bzw. lokale Mitteilungen) abmelden. Fehler halten den Wechsel nicht auf.
 */
export async function leaveOldAccount({ stopHr, release }) {
	await Promise.resolve().then(stopHr).catch(() => {});
	await Promise.resolve().then(release).catch(() => {});
}

/** L-G03: Titel auf der Anmeldeseite, wenn die Anmeldung abgelaufen ist und Einheiten warten. */
export const expiredTitle = (n) => `Anmeldung abgelaufen · ${n} ${n === 1 ? 'Einheit wartet' : 'Einheiten warten'}`;
