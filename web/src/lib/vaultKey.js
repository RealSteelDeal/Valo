import { keyStore } from './vault.js';

// Entsperrter Datenschlüssel (DEK) des angemeldeten Kontos, Ende-zu-Ende-Verschlüsselung Stufe 1, Schnitt F-E3
// (Konzept `docs/konzepte/freunde-e2e.md` 5.5, 7.1, 7.4, 7.10). Abgelegt nicht extrahierbar in IndexedDB `tl-vault`
// (`keyStore` aus vault.js, Rückfall Speicher), hier zusätzlich im Speicher der Seite, damit `userField` beim Abgleich
// nicht jedes Mal IndexedDB öffnet. Schreiben (`setVaultKey`) nur nach Einrichten bzw. Entsperren (Oberfläche
// über `vaultSetup.js`). Kontodaten: Abmelden und Kontowechsel löschen alles (`forgetVaultKey`, über account.js).

let store = null;
const ks = () => (store ||= keyStore());
/** { uid, kid, key } oder null */
let current = null;
// Erhöht bei jedem Setzen und Vergessen: Ein langsames Laden aus IndexedDB überschreibt danach nichts mehr.
let gen = 0;
const listeners = new Set();
const notify = () => listeners.forEach((f) => f(current));
// Schlüssel, den `setVaultKey` gerade ablegt ({ uid, kid }): Ein Abgleich, der noch die alte Kennung kennt, löscht ihn
// nicht (`dropVaultKey` mit `kid`).
let setting = null;

/** Schlüssel dieses Kontos, falls schon geladen (synchron). */
export const vaultKey = (uid) => (uid && current?.uid === uid ? current : null);

/** Schlüssel dieses Kontos aus dem Speicher bzw. aus `tl-vault` laden; null = auf diesem Gerät nicht entsperrt. */
export async function loadVaultKey(uid) {
	if (!uid) return null;
	const have = vaultKey(uid);
	if (have) return have;
	const g = gen;
	const entry = await ks().get(uid).catch(() => null);
	if (entry && g === gen) current = { uid, kid: entry.kid, key: entry.key };
	return vaultKey(uid);
}

/**
 * Nach dem Einrichten bzw. Entsperren (F-E4): nicht extrahierbaren Schlüssel ablegen und merken. `true`, wenn er
 * einen Neustart übersteht (IndexedDB), sonst gilt er nur bis zum Neuladen (5.5, Rückfall). Extrahierbar → Fehler.
 */
export async function setVaultKey(uid, { kid, key }) {
	const g = ++gen;
	const mine = { uid, kid };
	setting = mine;
	let persistent;
	try {
		persistent = await ks().put(uid, { kid, key });
	} finally {
		if (setting === mine) setting = null;
	}
	if (g === gen) {
		current = { uid, kid, key };
		notify();
	}
	return persistent;
}

/**
 * Schlüssel mit veralteter Kennung (anderes Gerät hat ihn neu erzeugt, 7.4) bzw. eines Kontos, das die Verschlüsselung
 * zurückgesetzt hat: vergessen und aus `tl-vault` entfernen. Das Gerät ist danach gesperrt. Mit `kid` nur, wenn das
 * noch der Schlüssel dieses Geräts ist: Hat dieses Gerät inzwischen einen neueren (Schlüssel neu erzeugt, F-E5), bleibt er.
 */
export async function dropVaultKey(uid, kid) {
	if (!uid) return;
	if (kid) {
		if (current?.uid === uid && current.kid !== kid) return;
		if (setting?.uid === uid && setting.kid !== kid) return;
		const stored = current?.uid === uid ? current : await ks().get(uid).catch(() => null);
		if (stored && stored.kid !== kid) return;
		if (setting?.uid === uid && setting.kid !== kid) return; // während des Lesens begonnen
	}
	gen++; // auch ohne geladenen Schlüssel: Ein laufendes Laden trüge den gelöschten sonst nach
	const forget = () => {
		if (current?.uid !== uid) return;
		current = null;
		notify();
	};
	forget();
	await ks().remove(uid).catch(() => {});
	if (kid && current?.kid === kid) { // erst während des Löschens geladen
		gen++;
		forget();
	}
}

// Alter Schlüssel nach „Schlüssel neu erzeugen“, solange Fotos eines anderen Geräts noch nicht umgepackt sind
// (Code-Review 23. 12. 2026, KRYPT-09): eigener Eintrag in `tl-vault`, nicht extrahierbar; Abmelden löscht ihn mit.
// Bis zu drei (31. 12. 2026): Scheitert das Umpacken auch beim nächsten Wechsel, darf der ältere nicht überschrieben
// werden, sonst wären dessen Fotos verloren; sind alle belegt, weicht der jüngste.
const oldIds = (uid) => ['', '2', '3'].map((n) => `${uid}:old${n}`);
const oldAt = (id) => ks().get(id).catch(() => null);
export async function keepOldVaultKey(uid, { kid, key }) {
	const ids = oldIds(uid);
	const kept = await Promise.all(ids.map(oldAt));
	const i = kept.findIndex((k) => !k || k.kid === kid);
	return ks().put(ids[i < 0 ? ids.length - 1 : i], { kid, key });
}
/** Alte Schlüssel in der Reihenfolge ihrer Plätze: [{ kid, key }]. */
export const oldVaultKeys = async (uid) => (await Promise.all(oldIds(uid).map(oldAt))).filter(Boolean);
/** Einen alten Schlüssel löschen; ohne `kid` alle (Verschlüsselung zurückgesetzt). */
export async function dropOldVaultKey(uid, kid) {
	for (const id of oldIds(uid)) if (!kid || (await oldAt(id))?.kid === kid) await ks().remove(id).catch(() => {});
}

/**
 * Abmelden, Kontowechsel: alles weg (Speicher, Inhalt und Datenbank `tl-vault`). `false`, wenn eine fremde Verbindung
 * das Löschen der Datenbank blockiert hat – die Schlüssel sind dann trotzdem schon gelöscht (vault.js `clear`).
 */
export async function forgetVaultKey() {
	gen++;
	const had = !!current;
	current = null;
	if (had) notify();
	return ks().clear().catch(() => false);
}

let paused = 0;
let idle = null;
let wake = null;
const resumers = new Set();
/**
 * Anhalten der Abgleiche (F-E5): Während „Schlüssel neu erzeugen“ bzw. „Zurücksetzen“ den Schlüssel bzw. die Blobs am
 * Konto tauschen, warten verschlüsselte Abgleiche der Kontofelder (`vaultIdle`) und Foto-Uploads bzw. das Umladen
 * setzen aus (`vaultPaused`, danach `onVaultResume`). Sonst läse ein Abgleich die neue Kennung mit dem alten Schlüssel
 * bzw. legte ein Foto nur für den alten Schlüssel an. → Funktion zum Freigeben (mehrfach aufrufbar).
 */
export function pauseVault() {
	if (paused++ === 0) idle = new Promise((r) => (wake = r));
	let open = true;
	return () => {
		if (!open) return;
		open = false;
		if (--paused > 0) return;
		idle = null;
		wake();
		resumers.forEach((f) => f());
	};
}
export const vaultPaused = () => paused > 0;
/** Erfüllt, sobald nichts mehr angehalten ist. */
export const vaultIdle = () => idle || Promise.resolve();
export const onVaultResume = (f) => {
	resumers.add(f);
	return () => resumers.delete(f);
};

/** Meldet jeden neuen bzw. vergessenen Schlüssel ({ uid, kid, key } oder null). */
export const onVaultKey = (f) => {
	listeners.add(f);
	return () => listeners.delete(f);
};
