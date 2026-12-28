// Körperprofil als Formular, das jedes Feld von selbst speichert (L-Z03): Zustand und Abläufe für „Körper und Puls“ und für
// „Pulsgurt und Health“ (Ruhepuls vom Gurt, Gewicht aus Health). Aufruf während der Initialisierung der Seite (leaveGuard,
// onMount). Gültige Felder speichern, ein ungültiges hält nur sich selbst zurück; verschlüsselt und gesperrt speichert nichts.
import { onMount, tick } from 'svelte';
import { pb } from './pb.js';
import { readProfile, saveProfile, validateProfile, profileValues, profileField, profileSavable } from './profile.js';
import { leaveGuard } from './leaveGuard.svelte.js';
import { saveEntry } from './body.js';
import { LockedError } from './userField.js';

const SAVE_WAIT_MS = 600;
const LOCKED_TEXT = 'Nicht gespeichert: Dein Körperprofil ist verschlüsselt und auf diesem Gerät gesperrt. Erst entsperren.';
const INPUT = { birth_year: 'birth-year', body_fat_pct: 'body-fat', height_cm: 'height-cm', hr_rest: 'hr-rest', hr_max: 'hr-max' };

export const profileStateText = (st) => (st === 'speichert' ? 'Speichert …' : st === 'gespeichert' ? 'Gespeichert' : st === 'lokal' ? 'Auf dem Gerät gespeichert – wird hochgeladen, sobald Netz da ist.' : '');

/** `fields: false`: Seite ohne die Eingabefelder (Pulsgurt und Health), dort fragt beim Verlassen nichts nach. */
export function profileForm({ fields = true } = {}) {
	let prof = $state(readProfile());
	let saved = $state(readProfile());
	// Verschlüsselt und auf diesem Gerät gesperrt (F-E4, 7.8): kein leeres Formular, sondern der Weg zum Entsperren.
	let locked = $state(profileField.locked());
	let lockMsg = $state('');
	let status = $state(''); // 'speichert'/'ungültig' = noch nicht lokal gespeichert: kein Neuladen für ein Update (data-unsaved)
	let from = $state('body');
	let touched = $state({}); // Fehler rot erst nach dem Verlassen des Felds
	const err = $derived(validateProfile(prof));
	let timer = null;
	let gen = 0; // nur die letzte Änderung setzt den Status (ältere Uploads können später fertig werden)

	// Nur geänderte Gewichts- oder Körperfettangaben kommen in den Verlauf – nicht jede Profiländerung (z. B. Ruhepuls).
	const bodyOf = (p) => { const v = profileValues(p); return { kg: v.weight_kg, fat: v.body_fat_pct }; };
	let savedBody = bodyOf(prof);

	// false: Das Körperprofil ist inzwischen gesperrt (F-E4) – nichts gespeichert, statt eines unbehandelten LockedError.
	function saveNow() {
		const raw = $state.snapshot(prof);
		const snap = profileSavable(raw, validateProfile(raw), saved);
		try {
			saveProfile(snap);
		} catch (e) {
			if (!(e instanceof LockedError)) throw e;
			locked = true;
			status = '';
			lockMsg = LOCKED_TEXT;
			return false;
		}
		const now = bodyOf(snap);
		const changed = Object.fromEntries(Object.entries(now).filter(([k, v]) => v && v !== savedBody[k]));
		if (Object.keys(changed).length) {
			try { saveEntry(new Date(), changed); } catch (e) { if (!(e instanceof LockedError)) throw e; }
		}
		savedBody = now;
		saved = readProfile();
		return true;
	}
	const invalid = () => Object.keys(validateProfile(prof)).length > 0;
	async function commit(n) {
		const bad = invalid();
		if (!saveNow()) return;
		await profileField.sync();
		if (n === gen && status === 'speichert') status = bad ? 'ungültig' : profileField.pending() ? 'lokal' : 'gespeichert';
	}
	function changed(where = 'body') {
		from = where;
		clearTimeout(timer);
		const n = ++gen;
		status = 'speichert';
		timer = setTimeout(() => { timer = null; commit(n); }, SAVE_WAIT_MS);
	}
	// Verlassen des Felds: Fehler zeigen und sofort speichern, was gültig ist
	function blur(k) {
		touched[k] = true;
		if (!timer) return;
		clearTimeout(timer);
		timer = null;
		commit(gen);
	}
	// Seite verlassen oder App in den Hintergrund, bevor die Wartezeit um ist (SEITEN-06): letzte Eingabe sofort speichern
	function flush() {
		if (!timer) return;
		clearTimeout(timer);
		timer = null;
		try { if (saveNow()) profileField.sync(); } catch { /* beim Verlassen nichts mehr zu melden */ }
	}

	// Verlassen der Seite mit ungültigem Feld (L-Z03, M-14): „Korrigieren“ springt ins Feld, „Eingabe verwerfen“ geht
	const guard = leaveGuard(() => fields && !locked && invalid());
	async function fix() {
		guard.close();
		const k = Object.keys(err)[0];
		if (!k) return;
		for (const f of Object.keys(err)) touched[f] = true;
		await tick();
		document.getElementById(INPUT[k])?.focus();
	}

	onMount(() => {
		const sync = () => {
			if (!timer && status !== 'speichert' && status !== 'ungültig') { prof = readProfile(); savedBody = bodyOf(prof); }
			saved = readProfile();
		};
		const unAuth = pb.authStore.onChange(sync);
		const unProf = profileField.on((v, st) => {
			locked = !!st?.locked;
			sync();
			if (status === 'lokal' && !profileField.pending()) status = 'gespeichert';
		});
		profileField.sync();
		const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
		document.addEventListener('visibilitychange', onHide);
		addEventListener('pagehide', flush);
		return () => {
			unAuth();
			unProf();
			document.removeEventListener('visibilitychange', onHide);
			removeEventListener('pagehide', flush);
			flush();
		};
	});

	return {
		get prof() { return prof; },
		get saved() { return saved; },
		get err() { return err; },
		get locked() { return locked; },
		get lockMsg() { return lockMsg; },
		get state() { return status; },
		get from() { return from; },
		get unsaved() { return status === 'speichert' || status === 'ungültig'; },
		shown: (k) => (touched[k] ? err[k] : ''),
		changed, blur, guard, fix
	};
}
