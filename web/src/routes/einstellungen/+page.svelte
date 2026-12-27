<script>
	import Dots from '$lib/Dots.svelte';
	import OkText from '$lib/OkText.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { actionError, failReason } from '$lib/safeSend';
	import { readNotify, saveNotify, weeklyHint } from '$lib/notify';
	import { pushSupport, permission, deviceEnabled, enablePush, disablePush, sendTest, refreshPush } from '$lib/push';
	import { localEnabled, localPermission, enableLocal, disableLocal, localTest } from '$lib/localNotify';
	import { remoteActive, syncRemote } from '$lib/apnsPush';
	import { readProfile, saveProfile, validateProfile, profileValues, profileField, profileLine, profileSavable, unsavedFieldsText, weightShown } from '$lib/profile';
	import { leaveGuard } from '$lib/leaveGuard.svelte.js';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import { setSettings } from './context.js';
	import ProfileSettings from './ProfileSettings.svelte';
	import PulseSettings from './PulseSettings.svelte';
	import GearSettings from './GearSettings.svelte';
	import NotifySettings from './NotifySettings.svelte';
	import { signOut, refreshAuthOrLeave } from '$lib/accountApi';
	import LogoutSheet from '$lib/LogoutSheet.svelte';
	import { dailyNeed } from '$lib/energy';
	import { saveEntry, bodyLog } from '$lib/body';
	import { cachedCatalog, loadCatalog } from '$lib/data';
	import { hrSupported, scan, connect, disconnect, listen, savedDevice, saveDevice, seenMax, rememberSeenMax, hrZones, restingFrom, knownState } from '$lib/hr';
	import { healthSupported, healthEnabled, enableHealth, disableHealth, latestWeight, weightDiffers } from '$lib/health';
	import { MODE_CHOICES, modePref, resolvedMode, setMode, setTheme, themePref, appearanceSummary, colorsPref } from '$lib/appearance';
	import ThemePicker from '$lib/ThemePicker.svelte';
	import ColorSettings from '$lib/ColorSettings.svelte';
	import { soundEnabled, warnEnabled, setSound, setWarn, unlockAudio, beep, speechEnabled, setSpeech, speechSupported, say } from '$lib/sound';
	import { plates, setAvailable } from '$lib/plates';
	import { loadSteps } from '$lib/loadsteps';
	import { gearRows, gearTeaser } from '$lib/gearSetup';
	import GearSheet from '$lib/GearSheet.svelte';
	import LoadRefReview from '$lib/LoadRefReview.svelte';
	import { reviewCandidates, readChecked } from '$lib/loadRefReview.js';
	import { cachedStatsData, knownEntries, loadStatsData } from '$lib/stats';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import { trackingOf } from '$lib/exercises';
	import { coach, coachSummary } from '$lib/coach';
	import { toaster } from '$lib/toast.svelte.js';
	import UndoToast from '$lib/UndoToast.svelte';
	import DataExport from '$lib/DataExport.svelte';
	import JsonExport from '$lib/JsonExport.svelte';
	import ConsentSettings from '$lib/ConsentSettings.svelte';
	import { readConsent, onConsent, hasB } from '$lib/consent';
	import PasswordSheet from '$lib/PasswordSheet.svelte';
	import PasskeySettings from '$lib/PasskeySettings.svelte';
	import StudioExtras from '$lib/StudioExtras.svelte';
	import { passkeySupported } from '$lib/passkey';
	import DeleteAccountSheet from '$lib/DeleteAccountSheet.svelte';
	import InviteSettings from '$lib/InviteSettings.svelte';
	import { loadInvites, showInvites, inviteTeaser } from '$lib/invite';
	import { isLegacyAccount } from '$lib/legacy';
	import { loadAbout, emailChangeHref } from '$lib/privacy';
	import Users from '@lucide/svelte/icons/users';
	import LockedNote from '$lib/LockedNote.svelte';
	import { LockedError } from '$lib/userField';
	import { isNative } from '$lib/platform';
	import { vaultStatus, vaultSummary, refreshVaultStatus, onVaultChange } from '$lib/vaultSetup';
	import { breakNotes } from '$lib/breakNotes';
	import { tipsState, ACTIVE_TIP_CATS, setTipsOn, setCat, resetHidden, hiddenCount, tipsOn, catOn } from '$lib/tips';

	const TOGGLES = [
		['rest', 'Pausen- und Timer-Ende', 'Meldet sich, wenn die Satzpause, das Aufwärmen oder die Ausdauer vorbei ist – auch bei gesperrtem Bildschirm.'],
		['reminder', 'Erinnerung an die Einheit', ''],
		['catchup', 'Woche umplanen', 'Am Morgen, nachdem eine geplante Kraft-Einheit ausgefallen ist, mit einem freien Tag als Vorschlag. Vorgabe: aus.'],
		['upload', 'Hinweis aufs Hochladen', 'Wenn eine Einheit 12 Stunden nach dem Start noch nicht am Server ist.'],
		['weekly', 'Wochenrückblick', weeklyHint(pb.authStore.record)]
	];

	let n = $state(readNotify());
	// Vorlauf der Erinnerung (L-N04): eigenes Kontofeld, wirkt sofort, Rückgängig über das Segment
	let leadV = $state(String(remindLead.get()));
	function pickLead(v) {
		leadV = v;
		remindLead.set(validLead(v));
		doneArea('mitteilungen');
		refreshPush();
	}
	// Erinnerung ans Wiegen (L-W04): eigenes Kontofeld wie der Vorlauf, wirkt sofort, auch ohne Netz (Abgleich später)
	let weighV = $state(weighRemind.get());
	function setWeigh(patch) {
		weighV = validWeigh({ ...$state.snapshot(weighV), ...patch });
		weighRemind.set(weighV);
		doneArea('mitteilungen');
		refreshPush();
	}
	// Erinnerung „Woche planen“ (Wochenplanung neu, 20. 12. 2026): eigenes Kontofeld, wirkt sofort, auch ohne Netz
	let planV = $state(planRemind.get());
	function setPlan(patch) {
		planV = validPlanRemind({ ...$state.snapshot(planV), ...patch });
		planRemind.set(planV);
		doneArea('mitteilungen');
		refreshPush();
	}
	const PLAN_MODES = [{ value: 'review', label: 'Mit dem Rückblick' }, { value: 'day', label: 'Eigener Tag' }];
	const PLAN_DAY_CHOICES = PLAN_REMIND_DAYS.map(([value, label]) => ({ value, label }));
	const toggleWeighDay = (d) => setWeigh({ days: weighV.days.includes(d) ? weighV.days.filter((x) => x !== d) : [...weighV.days, d] });
	let support = $state('ok');
	let perm = $state('default');
	let enabled = $state(false);
	let busy = $state(false);
	let msg = $state('');
	let saveState = $state('');
	let timer;
	let prof = $state(readProfile());
	// Verschlüsselt und auf diesem Gerät gesperrt (F-E4, 7.8): kein leeres Formular, sondern der Weg zum Entsperren.
	let profLocked = $state(profileField.locked());
	let profLockMsg = $state('');
	let profState = $state(''); // 'speichert'/'ungültig' = noch nicht lokal gespeichert: kein Neuladen für ein Update (data-unsaved)
	let profTimer;
	const profErr = $derived(validateProfile(prof));
	// L-Z03: Teaser aus dem gespeicherten Stand; Fehler rot erst nach dem Verlassen des Felds (touched)
	let savedProf = $state(readProfile());
	let touched = $state({});
	const showErr = (k) => (touched[k] ? profErr[k] : '');
	let bodyV = $state([]);
	const weightNow = $derived(weightShown(savedProf, bodyV));
	const need = $derived(Object.keys(profErr).length ? null : dailyNeed(profileValues(prof)));
	const fmtK = (v) => Math.round(v).toLocaleString('de-AT');
	const profText = (st) => (st === 'speichert' ? 'Speichert …' : st === 'gespeichert' ? 'Gespeichert' : st === 'lokal' ? 'Auf dem Gerät gespeichert – wird hochgeladen, sobald Netz da ist.' : '');
	let profFrom = $state('body');
	// Nur geänderte Gewichts- oder Körperfettangaben kommen in den Verlauf – nicht jede Profiländerung (z. B. Ruhepuls).
	const bodyOf = (p) => { const v = profileValues(p); return { kg: v.weight_kg, fat: v.body_fat_pct }; };
	let savedBody = bodyOf(prof);
	// false: Das Körperprofil ist inzwischen gesperrt (F-E4) – nichts gespeichert, statt eines unbehandelten LockedError.
	function saveProfNow() {
		const raw = $state.snapshot(prof);
		const snap = profileSavable(raw, validateProfile(raw), savedProf);
		try {
			saveProfile(snap);
		} catch (e) {
			if (!(e instanceof LockedError)) throw e;
			profLocked = true;
			profState = '';
			profLockMsg = 'Nicht gespeichert: Dein Körperprofil ist verschlüsselt und auf diesem Gerät gesperrt. Erst entsperren.';
			return false;
		}
		const now = bodyOf(snap);
		const changed = Object.fromEntries(Object.entries(now).filter(([k, v]) => v && v !== savedBody[k]));
		if (Object.keys(changed).length) {
			try { saveEntry(new Date(), changed); } catch (e) { if (!(e instanceof LockedError)) throw e; }
		}
		savedBody = now;
		savedProf = readProfile();
		return true;
	}
	let profGen = 0; // nur die letzte Änderung setzt den Status (ältere Uploads können später fertig werden)
	function profChanged(from = 'body') {
		profFrom = from;
		clearTimeout(profTimer);
		profTimer = null;
		const gen = ++profGen;
		// Feld für Feld (L-Z03): gültige Felder speichern, ein ungültiges hält nur sich selbst zurück
		const bad = Object.keys(validateProfile(prof)).length > 0;
		profState = 'speichert';
		profTimer = setTimeout(async () => {
			profTimer = null;
			if (!saveProfNow()) return;
			await profileField.sync();
			if (gen === profGen && profState === 'speichert') profState = bad ? 'ungültig' : profileField.pending() ? 'lokal' : 'gespeichert';
		}, 600);
	}
	// Verlassen des Felds: Fehler zeigen und sofort speichern, was gültig ist
	function profBlur(k) {
		touched[k] = true;
		if (profTimer) {
			clearTimeout(profTimer);
			profTimer = null;
			const bad = Object.keys(validateProfile(prof)).length > 0;
			const gen = profGen;
			if (saveProfNow()) profileField.sync().then(() => { if (gen === profGen && profState === 'speichert') profState = bad ? 'ungültig' : profileField.pending() ? 'lokal' : 'gespeichert'; });
		}
	}
	// Verlassen der Seite mit ungültigem Feld (L-Z03, M-14): „Korrigieren“ springt ins Feld, „Eingabe verwerfen“ geht
	const PROF_INPUT = { birth_year: 'birth-year', body_fat_pct: 'body-fat', height_cm: 'height-cm', hr_rest: 'hr-rest', hr_max: 'hr-max' };
	const profGuard = leaveGuard(() => !profLocked && Object.keys(validateProfile(prof)).length > 0);
	async function fixProfile() {
		profGuard.close();
		const k = Object.keys(profErr)[0];
		if (!k) return;
		for (const f of Object.keys(profErr)) touched[f] = true;
		const hr = k === 'hr_rest' || k === 'hr_max';
		if (hr) acc.puls = true; else acc.koerperprofil = true;
		await tick();
		document.getElementById(PROF_INPUT[k])?.focus();
	}

	let logoutAsk = $state(null);
	let loggingOut = $state(false);
	async function logout(force = false) {
		loggingOut = true;
		if (profTimer) { clearTimeout(profTimer); profTimer = null; saveProfNow(); } // Eingabe der letzten 600 ms nicht verlieren
		// Gemeinsamer Weg (accountApi.js): hochladen, bei Übrigem nachfragen, sonst Gerät abmelden und Kontodaten löschen
		const ask = await signOut({ force });
		if (ask) { logoutAsk = ask; loggingOut = false; return; }
		location.replace('/'); // frischer Start: nichts aus dem Speicher des alten Kontos bleibt stehen
	}

	const REST_SEC = 120;
	const hrOk = hrSupported();
	let seen = $state(seenMax());
	const zones = $derived(profErr.birth_year || profErr.hr_rest || profErr.hr_max ? null : hrZones(profileValues(prof), seen));
	let hrDev = $state(savedDevice());
	let found = $state(null);
	let scanning = $state(false);
	let hrMsg = $state('');
	let hrDenied = $state(false); // Suche scheiterte, weil Bluetooth für die App nicht erlaubt ist
	let measuring = $state(null);
	let stopMeasure = null;

	async function findBelt() {
		scanning = true;
		hrMsg = '';
		hrDenied = false;
		found = null;
		try {
			found = await scan(8);
			if (!found.length) hrMsg = 'Kein Gurt gefunden. Gurt anlegen, Elektroden anfeuchten und noch einmal suchen.';
		} catch (e) {
			// Nicht erlaubt: Status mit „Einstellungen öffnen“ als Hauptaktion (wie in der Einheit), kein Fließtext.
			hrDenied = e?.code === 'unauthorized';
			hrMsg = hrDenied ? '' : `Suche hat nicht geklappt: ${failReason(e)}`;
		}
		scanning = false;
	}
	function choose(d) {
		saveDevice(d);
		hrDev = d;
		found = null;
		hrMsg = `${d.name} gekoppelt. In der Einheit verbindet sich die App automatisch.`;
	}
	function forget() {
		saveDevice(null);
		hrDev = null;
		hrMsg = '';
	}
	// Ruhepuls: 2 min ruhig sitzen, niedrigstes 30-s-Mittel. Die 2 min laufen erst ab dem ersten Messwert; bis dahin
	// (und nach einem Ausfall des Gurts, der die Messung neu beginnen lässt) steht nur der Gurt-Status mit seiner Aktion da.
	async function measureRest() {
		if (profLocked) return; // Ruhepuls steht im Körperprofil; gesperrt gäbe es nichts zu speichern
		let list = [];
		hrMsg = '';
		hrDenied = false;
		measuring = { left: REST_SEC, bpm: null, state: '', since: 0 };
		const restart = () => { list = []; measuring.since = 0; measuring.bpm = null; measuring.left = REST_SEC; };
		let un = () => {};
		const handlers = {
			onHr: (e) => {
				if (!measuring) return;
				if (!measuring.since) { restart(); measuring.since = Date.now(); }
				list.push(e);
				measuring.bpm = e.bpm;
				measuring.state = 'connected';
			},
			onStatus: (e) => {
				if (!measuring) return;
				measuring.state = e.state;
				if (e.state !== 'connected' && measuring.since) restart();
			}
		};
		try {
			un = await listen(handlers);
			await connect(hrDev.id);
		} catch (e) {
			un();
			measuring = null;
			hrMsg = `Verbinden hat nicht geklappt: ${failReason(e)}`;
			return;
		}
		// Bluetooth aus oder Gurt schon verbunden, aber still: Das Modul meldet keinen Wechsel, also Stand abfragen.
		knownState().then((st) => { if (measuring && !measuring.state && st) measuring.state = st; });
		const iv = setInterval(() => {
			if (!measuring?.since) return;
			const left = REST_SEC - Math.floor((Date.now() - measuring.since) / 1000);
			if (left > 0) measuring.left = left;
			else stop(true);
		}, 1000);
		function stop(done) {
			clearInterval(iv);
			un();
			disconnect();
			measuring = null;
			stopMeasure = null;
			if (!done) return;
			const r = restingFrom(list);
			if (r) { prof.hr_rest = String(r); profChanged('hr'); hrMsg = `Ruhepuls ${r} gemessen und eingetragen.`; }
			else hrMsg = 'Zu wenige Messwerte – sitzt der Gurt richtig?';
		}
		stopMeasure = stop;
	}

	const healthOk = healthSupported();
	let healthOn = $state(healthEnabled());
	let healthMsg = $state('');
	let healthWeight = $state(null);
	const weightHint = $derived(!profLocked && healthWeight && weightDiffers(healthWeight.kg, prof.weight_kg) ? healthWeight : null);
	async function loadWeight() {
		try { healthWeight = await latestWeight(); } catch { healthWeight = null; }
	}
	async function connectHealth() {
		healthMsg = '';
		try {
			await enableHealth();
			healthOn = true;
			healthMsg = 'Verbunden. Neue Einheiten landen nach dem Speichern in Health.';
			loadWeight();
		} catch (e) {
			healthMsg = `Verbinden mit Health hat nicht geklappt: ${failReason(e)}`;
		}
	}
	function disconnectHealth() {
		disableHealth();
		healthOn = false;
		healthWeight = null;
		healthMsg = 'Getrennt. Die Freigaben selbst verwaltest du in der Health-App unter Teilen → Apps.';
	}
	function takeWeight() {
		prof.weight_kg = String(weightHint.kg);
		profChanged();
	}

	let catalog = $state(cachedCatalog());

	// Darstellung (Gerätedaten, wirkt sofort über das Startskript; R3 Modus, R4 Theme). Systemwechsel bei „Automatisch“
	// meldet „tl-mode“.
	let modeV = $state(modePref());
	let modeNow = $state(resolvedMode());
	let themeV = $state(themePref());
	let ownColors = $state(colorsPref()); // R5: eigene Farben je Theme (Kurzfassung „eigene Farben“)
	const pickMode = (m) => { modeV = m; modeNow = setMode(m); };
	const pickTheme = (t) => { if (t === themeV) return; themeV = t; modeNow = setTheme(t); };
	const MODE_ICONS = { auto: SunMoon, light: Sun, dark: Moon };
	const modeOptions = MODE_CHOICES.map((c) => ({ ...c, icon: MODE_ICONS[c.key] }));
	const modeHelp = $derived(modeV === 'auto' ? `Folgt der Einstellung des Geräts, gerade ${modeNow === 'dark' ? 'dunkel' : 'hell'}. Gilt nur auf diesem Gerät.` : 'Gilt nur auf diesem Gerät.');

	// Im Studio: Ton (Gerätedaten) und Scheibenrechner (am Konto, offline nachgereicht).
	let soundOn = $state(soundEnabled());
	let warnOn = $state(warnEnabled());
	function toggleSound(on) {
		soundOn = on;
		setSound(on);
		if (on) { unlockAudio(); beep('end'); } // Hörprobe; der Tipp gibt iOS-Audio frei
	}
	const toggleWarn = (on) => { warnOn = on; setWarn(on); };
	// W1: Sprachansage (Gerätedaten); nur, wo der Browser sprechen kann. Die Hörprobe gibt die Ausgabe in iOS frei.
	const canSpeak = speechSupported();
	const canPasskey = passkeySupported();
	let speechOn = $state(speechEnabled());
	function toggleSpeech(on) {
		speechOn = on;
		setSpeech(on);
		if (on) say('Weiter mit Bankdrücken.');
	}
	let plateCfg = $state(plates.get());
	// Spiegel des Trainingsprofils (userField ist nicht reaktiv)
	let coachV = $state(coach.get());
	let coachLocked = $state(coach.locked()); // gesperrt ≠ leer: nie „Noch nicht ausgefüllt“ für ein gesperrtes Profil
	let plateHint = $state('');
	const toast = toaster();
	const fmtKg = (v) => String(v).replace('.', ',');
	function togglePlate(p) {
		const on = plateCfg.avail.includes(p);
		if (on && plateCfg.avail.length === 1) { plateHint = 'Mindestens eine Scheibe bleibt ausgewählt.'; return; }
		plateHint = '';
		plateCfg = setAvailable(on ? plateCfg.avail.filter((x) => x !== p) : [...plateCfg.avail, p]);
	}
	const exName = (key) => catalog.exercises.find((e) => e.key === key)?.name || key;
	// Scheiben & Gewichte (L-Z01, Leitentscheidung G05 C): eingerichtete Übungen; Tipp öffnet das Sheet „Gewicht“,
	// „Übung einrichten“ erst den Picker (Kraft-Übungen mit Gewicht), danach dasselbe Sheet
	let stepCfg = $state(loadSteps.get());
	const gearList = $derived(gearRows({ plates: plateCfg, steps: stepCfg }, exName));
	let gearFor = $state(null);
	let gearPick = $state(false);
	const gearable = (e) => e.kind !== 'cardio' && ['weight_reps', 'assisted'].includes(trackingOf(e));
	const gearEx = (key) => { const e = catalog.exercises.find((x) => x.key === key); return e ? { ...e, tracking: trackingOf(e) } : { key, name: key, tracking: 'weight_reps' }; };
	function pickGear(keys) {
		gearPick = false;
		if (keys[0]) gearFor = gearEx(keys[0]);
	}

	// Tipps (am Konto, users.tips): Hauptschalter, Kategorien, Ausgeblendete zurücksetzen.
	let tipsV = $state(tipsState.get());
	let tipsLocked = $state(tipsState.locked());
	let tipsMsg = $state('');
	const hiddenTips = $derived(hiddenCount(tipsV));
	function resetTips() {
		tipsV = resetHidden();
		tipsMsg = 'Zurückgesetzt';
	}

	function refreshStatus() {
		support = pushSupport();
		if (support === 'native') {
			enabled = localEnabled();
			localPermission().then((p) => (perm = p)).catch(() => {});
			return;
		}
		perm = permission();
		enabled = deviceEnabled();
	}

	// Seite verlassen oder App in den Hintergrund, bevor die Wartezeit um ist (Code-Review 23. 12. 2026, SEITEN-06):
	// den umgelegten Schalter bzw. die letzte Eingabe im Körperprofil sofort speichern, wie beim Abmelden.
	function flushPending() {
		if (timer) { clearTimeout(timer); timer = null; persist(true); }
		if (profTimer) { clearTimeout(profTimer); profTimer = null; try { if (saveProfNow()) profileField.sync(); } catch { /* beim Verlassen nichts mehr zu melden */ } }
	}
	const onHide = () => { if (document.visibilityState === 'hidden') flushPending(); };

	async function persist(leaving = false) {
		saveState = 'speichert';
		try {
			await saveNotify($state.snapshot(n), { keepalive: leaving });
			saveState = 'gespeichert';
			refreshPush();
		} catch {
			// L-Z18: der Schalter zeigt nie einen Stand, den der Server nicht hat – zurück auf den gespeicherten
			n = readNotify();
			saveState = 'fehler';
		}
	}
	function changed() {
		doneArea('mitteilungen');
		devTick++;
		clearTimeout(timer);
		saveState = 'speichert';
		timer = setTimeout(() => { timer = null; persist(); }, 500);
	}

	async function run(fn, ok) {
		busy = true;
		msg = '';
		try {
			const r = await fn();
			msg = ok(r);
		} catch (e) {
			const m = e?.message || '';
			msg = m === 'denied' ? 'Mitteilungen wurden abgelehnt.' : m === 'dismissed' ? 'Keine Erlaubnis erteilt.' : actionError(e);
		}
		busy = false;
		refreshStatus();
	}
	const native = () => support === 'native';
	const enable = () => run(native() ? enableLocal : enablePush, () => 'Eingeschaltet. Schick dir zum Prüfen eine Testmitteilung.');
	const disable = () => run(native() ? disableLocal : disablePush, () => 'Auf diesem Gerät ausgeschaltet.');
	// iPhone-App am Server angemeldet: Die Testmitteilung nimmt denselben Weg wie die Erinnerungen (Server, Apple).
	const viaServer = () => !native() || remoteActive();
	// Hat der Server das Abo dieses iPhones inzwischen gelöscht, meldet die App es neu an und versucht es noch einmal
	const serverTest = () => sendTest().catch(async (e) => { if (!native()) throw e; await syncRemote({ force: true }); return sendTest(); });
	const test = () => run(viaServer() ? serverTest : localTest, (r) => (viaServer() ? `Gesendet an ${r.sent} ${r.sent === 1 ? 'Gerät' : 'Geräte'}${r.device && r.sent > 1 ? ', auch an dieses' : ''}.` : 'Kommt in 3 Sekunden – App dafür ruhig schließen.'));

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		refreshStatus();
		if (online) loadInvites().then((l) => { inviteList = l; }).catch(() => {});
		const sync = () => {
			if (saveState !== 'speichert') n = readNotify();
			if (!profTimer && profState !== 'speichert' && profState !== 'ungültig') { prof = readProfile(); savedBody = bodyOf(prof); }
			savedProf = readProfile();
		};
		const un = pb.authStore.onChange(() => { authRec = pb.authStore.record; sync(); });
		const goOnline = () => (online = true);
		const goOffline = () => (online = false);
		addEventListener('online', goOnline);
		addEventListener('offline', goOffline);
		const unProf = profileField.on((v, st) => {
			profLocked = !!st?.locked;
			sync();
			if (profState === 'lokal' && !profileField.pending()) profState = 'gespeichert';
		});
		profileField.sync();
		refreshAuthOrLeave().then((r) => r === 'ok' && sync());
		pb.collection('sessions').getList(1, 1, { sort: '-hr_max', fields: 'hr_max' })
			.then((r) => { rememberSeenMax(r.items[0]?.hr_max); seen = seenMax(); })
			.catch(() => {});
		if (healthOn) loadWeight();
		loadCatalog().then((c) => (catalog = c)).catch(() => {});
		const unPlates = plates.on((v) => (plateCfg = v));
		plates.sync();
		const unSteps = loadSteps.on((v) => (stepCfg = v));
		const unBody = bodyLog.on((v, st) => (bodyV = st?.locked ? [] : v));
		if (!bodyLog.locked?.()) bodyV = bodyLog.get();
		loadSteps.sync();
		refreshVaultStatus().then(() => (vaultSt = vaultStatus()));
		const unVault = onVaultChange(() => (vaultSt = vaultStatus()));
		const unCoach = coach.on((v, st) => { coachV = v; coachLocked = !!st?.locked; });
		coach.sync();
		const unTips = tipsState.on((v, st) => { tipsV = v; tipsLocked = !!st?.locked; });
		const unConsent = onConsent((x) => (consentV = x));
		tipsState.sync();
		const unProg = progressField.on((v) => (showOn = showAchievements(v)));
		progressField.sync();
		const unLead = remindLead.on((v) => (leadV = String(v)));
		remindLead.sync();
		const unWeigh = weighRemind.on((v) => (weighV = v));
		weighRemind.sync();
		const unPlan = planRemind.on((v) => (planV = v));
		planRemind.sync();
		const onMode = () => { modeV = modePref(); modeNow = resolvedMode(); };
		window.addEventListener('tl-mode', onMode);
		openFromHash();
		window.addEventListener('hashchange', openFromHash);
		document.addEventListener('visibilitychange', onHide);
		addEventListener('pagehide', flushPending);
		return () => { removeEventListener('online', goOnline); removeEventListener('offline', goOffline); window.removeEventListener('tl-mode', onMode); window.removeEventListener('hashchange', openFromHash); un(); unProf(); unPlates(); unSteps(); unBody(); unCoach(); unTips(); unProg(); unLead(); unWeigh(); unPlan(); unVault(); unConsent(); toast.clear(); document.removeEventListener('visibilitychange', onHide); removeEventListener('pagehide', flushPending); flushPending(); stopMeasure?.(false); };
	});
	import SunMoon from '@lucide/svelte/icons/sun-moon';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { openReport } from '$lib/report.svelte.js';
	import NetOnly from '$lib/NetOnly.svelte';
	import { openAreas, doneArea, DEVICE_SETUP_FLAG } from '$lib/deviceSetup';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import { progress as progressField } from '$lib/progressField';
	import { showAchievements, withShow } from '$lib/achieve';
	import Palette from '@lucide/svelte/icons/palette';
	import Info from '@lucide/svelte/icons/info';
	import PageHeader from '$lib/PageHeader.svelte';
	import Segment from '$lib/Segment.svelte';
	import { remindLead, validLead } from '$lib/remindLead';
	import { weighRemind, validWeigh } from '$lib/weighRemind';
	import { planRemind, validPlanRemind, PLAN_REMIND_DAYS } from '$lib/planRemind';
	import SettingRow from '$lib/SettingRow.svelte';
	import Message from '$lib/Message.svelte';

	// wie im Onboarding mit „Keine Angabe“ (K29)
	const SEX = [{ key: 'm', label: 'Mann' }, { key: 'f', label: 'Frau' }, { key: '', label: 'Keine Angabe', neutral: true }];
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import Database from '@lucide/svelte/icons/database';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Trash from '@lucide/svelte/icons/trash';
	import { hashId } from '$lib/target';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import ShieldAlert from '@lucide/svelte/icons/shield-exclamation-point';
	import LockOpen from '@lucide/svelte/icons/lock-open';
	import LockIcon from '@lucide/svelte/icons/lock';
	import FileLock from '@lucide/svelte/icons/file-lock';

	// Eine Seite mit vier Gruppen (Verschlanken N14, V10 a): je Zeile ein Link oder ein Akkordeon mit Kurzfassung des
	// Stands; Handlungsbedarf als Markierung im Teaser. Anker öffnen ihr Akkordeon (auch #pulsgurt/#health-puls im
	// Akkordeon „Puls & Verbindungen“) und scrollen zum Ziel.
	let acc = $state({ koerperprofil: false, puls: false, studio: false, scheiben: false, tipps: false, mitteilungen: false, darstellung: false, anmeldung: false, freunde: false, datenschutz: false, daten: false, 'konto-loeschen': false });
	const HASH_ACC = { pulsgurt: 'puls', 'health-puls': 'puls', konto: 'anmeldung', export: 'daten', erfolge: 'tipps' };
	// L-Z11: Ein Anker schließt das zuvor per Anker geöffnete Akkordeon (von Hand geöffnete bleiben offen)
	let anchorOpened = null;
	async function openFromHash() {
		const id = hashId(location.hash);
		const key = (Object.hasOwn(HASH_ACC, id) && HASH_ACC[id]) || (Object.hasOwn(acc, id) ? id : null);
		if (!key) return;
		if (anchorOpened && anchorOpened !== key) acc[anchorOpened] = false;
		anchorOpened = key;
		acc[key] = true;
		await tick();
		const el = document.getElementById(id);
		// verschachteltes Akkordeon (z. B. #scheiben aus dem Scheibenrechner) mit aufklappen
		const inner = el?.closest('details') ?? el?.querySelector?.('details');
		if (inner && key !== id) inner.open = true;
		el?.scrollIntoView();
	}

	// Hinweis unter Puls (Review E2): das Geburtsjahr steht im Akkordeon „Körperprofil“ – dorthin öffnen und das Feld fokussieren
	async function toBirthYear() {
		acc.koerperprofil = true;
		await tick();
		const el = document.getElementById('birth-year');
		el?.scrollIntoView({ block: 'center' });
		el?.focus({ preventScroll: true });
	}

	// Konto (Freunde-Paket F4, Konzept freunde.md 3.4, 3.8, 3.9, 6.2): alles außer Abmelden, Datenschutz und Über braucht Netz.
	let online = $state(typeof navigator === 'undefined' || navigator.onLine !== false);
	let authRec = $state(pb.authStore.record);
	// Verschlüsselung (F-E4): eigene Unterseite, hier nur der Stand als Kurzfassung.
	let vaultSt = $state(vaultStatus());
	// Pausengründe nur auf diesem Gerät (nie Klartext am Server): in der Kurzfassung auch bei „Aus“ nennen
	let notesLocal = $state(breakNotes.localOnly());
	$effect(() => breakNotes.on(() => (notesLocal = breakNotes.localOnly())));
	const email = $derived(authRec?.email || '');
	// Freunde (F7): Stand der Einladungen; das Akkordeon steht mit Kontingent bzw. Einladungen, ohne Stand beim Bestandskonto
	let inviteList = $state(null);
	const inviteShown = $derived(showInvites(inviteList, isLegacyAccount(authRec)));
	let pwOpen = $state(false);
	let pwMsg = $state('');
	let delOpen = $state(false);
	function passwordDone(r) {
		pwOpen = false;
		if (r === 'relogin') { pb.authStore.clear(); location.replace('/'); return; } // geändert, neue Anmeldung kam nicht zustande: Daten bleiben
		pwMsg = 'Passwort geändert. Andere Geräte werden abgemeldet.';
	}
	// „Erst exportieren“ aus der Rückfrage: Sheet zu, „Daten“ auf und zum Export
	async function toExport() {
		delOpen = false;
		acc.daten = true;
		await tick();
		document.querySelector('[data-json-export]')?.scrollIntoView({ block: 'center' });
	}
	// Ohne Netz nennt die Markierung im Teaser den Grund für gesperrte Knöpfe – einmal, nicht noch einmal darunter
	const netFlag = $derived(online ? [] : [{ text: 'Braucht Netz', tone: 'info' }]);
	const dataFlag = $derived(online ? [] : [{ text: 'Datei braucht Netz', tone: 'info' }]);
	// Datenschutz (F6): Stand der Einwilligungen als Kurzfassung (Spiegel tl-consent, frisch über onConsent)
	let consentV = $state(readConsent());
	// Bestandskonto ohne Entscheidung zu B: die Einschränkungen gelten weiter, „aus“ wäre falsch (UX-Prüfung K27)
	const consentTeaser = $derived(consentV ? `Gesundheitsangaben ${hasB(consentV) ? 'an' : isLegacyAccount(authRec) && !consentV.b ? 'wie bisher' : 'aus'} · Einwilligungen und Erklärung` : 'Einwilligungen und Datenschutzerklärung');

	let hri = $state({ show: false, exists: false, open: 0 });
	const profTeaser = $derived(profLocked ? 'Verschlüsselt · auf diesem Gerät gesperrt' : profileLine(savedProf) || 'Noch nicht ausgefüllt');
	const BODY_KEYS = ['birth_year', 'weight_kg', 'body_fat_pct', 'height_cm'];
	const bodyBad = $derived(BODY_KEYS.some((k) => profErr[k] && touched[k]) || (profState === 'ungültig' && profFrom === 'body'));
	const profFlags = $derived(bodyBad ? [{ text: 'Eingabe prüfen', tone: 'error' }] : profState === 'lokal' ? [{ text: 'Noch nicht hochgeladen', tone: 'info' }] : []);
	// L-Z05: der Teaser nennt die Bereiche (Ruhepuls, Pulsgurt, Puls aus Health) und je Bereich den Stand
	const pulsTeaser = $derived([
		profLocked ? 'Ruhepuls gesperrt' : savedProf.hr_rest ? `Ruhepuls ${savedProf.hr_rest}` : 'Ruhepuls offen',
		hrOk ? (hrDev ? `Pulsgurt ${hrDev.name}` : 'Pulsgurt') : '',
		hri.show && !isNative() ? (hri.exists ? 'Puls aus Health eingerichtet' : 'Puls aus Health') : '',
		healthOk ? (healthOn ? 'Health verbunden' : 'Health nicht verbunden') : ''
	].filter(Boolean).join(' · '));
	const pulsFlags = $derived([
		...devFlag('puls'),
		(profErr.hr_rest && touched.hr_rest) || (profErr.hr_max && touched.hr_max) || (profState === 'ungültig' && profFrom === 'hr') ? { text: 'Eingabe prüfen', tone: 'error' } : null,
		hri.open ? { text: hri.open === 1 ? '1 offener Puls-Import' : `${hri.open} offene Puls-Importe`, tone: 'info' } : null,
		weightHint ? { text: 'Health: Gewicht zum Übernehmen', tone: 'info' } : null
	].filter(Boolean));
	const studioTeaser = $derived(`Ton ${soundOn ? 'an' : 'aus'} · Vorwarnung ${soundOn && warnOn ? 'an' : 'aus'}${canSpeak && speechOn ? ' · Ansage an' : ''}`);
	const gearAccTeaser = $derived(gearTeaser({ plates: plateCfg, steps: stepCfg }));
	// L-E05: Hinweis „Alte Einträge prüfen“, bis jede Übung mit geändertem Bezug einmal angesehen ist
	let checked = $state(typeof localStorage !== 'undefined' ? readChecked() : {});
	let statsTick = $state(0);
	const reviewEntries = $derived.by(() => { void statsTick; try { return catalog ? knownEntries(cachedStatsData(), catalog) : []; } catch { return []; } });
	const reviewList = $derived(catalog ? reviewCandidates(reviewEntries, catalog.exercises, undefined, checked) : []);
	const gearFlags = $derived(reviewList.length ? [{ text: 'Alte Einträge prüfen', tone: 'info' }] : []);
	let reviewKey = $state('');
	function reviewSaved(res) {
		reviewKey = '';
		checked = readChecked();
		if (!res) return;
		loadStatsData().then(() => statsTick++).catch(() => {});
		toast.show(res.text, async () => { await res.undo(); await loadStatsData().catch(() => {}); statsTick++; });
	}
	const catsOn = $derived(ACTIVE_TIP_CATS.filter((c) => catOn(tipsV, c.key)).length);
	const catsText = $derived(catsOn === ACTIVE_TIP_CATS.length ? `alle ${ACTIVE_TIP_CATS.length} Arten` : `${catsOn} von ${ACTIVE_TIP_CATS.length} Arten`);
	// Schalter „Erfolge zeigen“ (Erfolge K1): am Konto (`users.progress.show`), alle Geräte gleich, sofort gespeichert
	let showOn = $state(showAchievements(progressField.get()));
	function toggleShow(on) {
		showOn = on;
		progressField.set(withShow($state.snapshot(progressField.get()), on));
	}
	const tipsAccTeaser = $derived(`Tipps ${tipsLocked ? 'gesperrt' : tipsOn(tipsV) ? `an${hiddenTips ? ` · ${hiddenTips} ausgeblendet` : ''}` : 'aus'} · Erfolge ${showOn ? 'an' : 'aus'}`);
	// Kontakt des Betreibers für „E-Mail ändern“ (UX-Prüfung K13): erst beim Aufklappen holen; ohne Angabe kein Verweis
	// auf „Über die App“, dort stünde nur „Angaben folgen“ (Sackgasse)
	let contact = $state(null);
	$effect(() => {
		if (!acc.anmeldung || contact !== null || !online) return;
		contact = '';
		// ohne Antwort wieder offen: mit Netz fragt der Effekt noch einmal
		loadAbout().then((a) => { contact = a ? (typeof a.operator?.contact === 'string' ? a.operator.contact.trim() : '') : (online ? '' : null); });
	});
	const contactMail = $derived(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact || ''));
	// Alle Schalter der Liste zählen, auch „Woche planen“ und „Ans Wiegen erinnern“ mit eigenem Kontofeld (Prüfung 23. 12. 2026, K-001)
	const KINDS_TOTAL = TOGGLES.length + 2;
	// Abmelden: liegt etwas nur hier, weil die Verschlüsselung fehlt oder das Gerät gesperrt ist?
	const vaultHolds = (view) => (!!view.unsent && vaultSt !== 'off' && vaultSt !== 'open') || !!view.localOnly;
	const kindsOn = $derived(TOGGLES.filter(([k]) => n[k]).length + (planV.on ? 1 : 0) + (weighV.on ? 1 : 0));
	// Ohne Mitteilungen auf diesem Gerät (nicht installiert, Browser ohne) wirken die Arten noch nicht: kein „5 von 7 an“ (UX-Prüfung K10)
	const noPush = $derived(support === 'install' || support === 'none');
	const notifyTeaser = $derived([
		support === 'none' ? 'Browser ohne Mitteilungen' : support === 'install' || perm === 'denied' ? '' : enabled ? 'Aktiv auf diesem Gerät' : 'Auf diesem Gerät aus',
		noPush ? '' : `${kindsOn} von ${KINDS_TOTAL} Arten an`
	].filter(Boolean).join(' · '));
	// L-Z16: neues Gerät – Bereiche ohne Gerätewert tragen „Auf diesem Gerät einrichten“, bis dort etwas gesetzt ist
	let devTick = $state(0);
	const devOpen = $derived.by(() => {
		void [devTick, soundOn, warnOn, speechOn, hrDev, healthOn, enabled];
		return openAreas({ pushOn: !!enabled });
	});
	const devFlag = (area) => (devOpen.includes(area) ? [{ text: DEVICE_SETUP_FLAG, tone: 'info' }] : []);
	const notifyFlags = $derived([
		...devFlag('mitteilungen'),
		support === 'install' ? { text: 'Erst installieren', tone: 'info' } : null,
		support !== 'install' && support !== 'none' && perm === 'denied' ? { text: 'Blockiert', tone: 'error' } : null,
		saveState === 'fehler' ? { text: 'Nicht gespeichert', tone: 'error' } : null
	].filter(Boolean));
	setSettings({
		disable, test, enable, TOGGLES, changed, pickLead, setPlan, PLAN_MODES, PLAN_DAY_CHOICES, setWeigh, toggleWeighDay,
		get notifyTeaser() { return notifyTeaser; },
		get notifyFlags() { return notifyFlags; },
		get acc() { return acc; },
		get support() { return support; },
		get perm() { return perm; },
		get enabled() { return enabled; },
		get busy() { return busy; },
		get msg() { return msg; },
		get leadV() { return leadV; },
		get n() { return n; },
		get online() { return online; },
		get planV() { return planV; },
		get weighV() { return weighV; },
		get noPush() { return noPush; },
		get saveState() { return saveState; },
		fmtKg, togglePlate, gearEx,
		get gearAccTeaser() { return gearAccTeaser; },
		get gearFlags() { return gearFlags; },
		get reviewList() { return reviewList; },
		set reviewKey(v) { reviewKey = v; },
		get plateCfg() { return plateCfg; },
		get plateHint() { return plateHint; },
		get gearList() { return gearList; },
		set gearFor(v) { gearFor = v; },
		set gearPick(v) { gearPick = v; },
		profChanged, profBlur, showErr, profText, toBirthYear, hrOk, measureRest, forget, findBelt, choose, healthOk, takeWeight, disconnectHealth, connectHealth,
		get pulsTeaser() { return pulsTeaser; },
		get pulsFlags() { return pulsFlags; },
		get profFrom() { return profFrom; },
		get profState() { return profState; },
		get profLocked() { return profLocked; },
		get profLockMsg() { return profLockMsg; },
		get prof() { return prof; },
		get profErr() { return profErr; },
		get zones() { return zones; },
		get measuring() { return measuring; },
		get stopMeasure() { return stopMeasure; },
		get hrDev() { return hrDev; },
		get scanning() { return scanning; },
		get found() { return found; },
		get hrMsg() { return hrMsg; },
		get hrDenied() { return hrDenied; },
		set hri(v) { hri = v; },
		get healthOn() { return healthOn; },
		get weightHint() { return weightHint; },
		get healthMsg() { return healthMsg; },
		SEX, fmtK,
		get profTeaser() { return profTeaser; },
		get profFlags() { return profFlags; },
		get weightNow() { return weightNow; },
		get need() { return need; },
	});
</script>

<main>
	<PageHeader title="Einstellungen" />

	<!-- Profil-Karte oben (Refresh 8. 12. 2026, Mockup „Einstellungen“): das Trainingsprofil als wichtigster Einstieg -->
	<div class="tl-acc profcard">
		<a class="tl-acc-link" href="/einstellungen/training">
			<span class="dc-icon profico" aria-hidden="true"><ClipboardList /></span>
			<span class="dc-body"><span class="dc-title">Dein Training</span><span class="dc-teaser"><Dots text={`Trainingsprofil · ${coachLocked ? 'verschlüsselt · auf diesem Gerät gesperrt' : coachSummary(coachV).replace(/^Noch /, 'noch ')}`} /></span></span>
			<ChevronRight class="dc-chev" aria-hidden="true" />
		</a>
	</div>

	<!-- Desktop: Profil über beiden Spalten, „Über dich“ und „In der App“ links, „Konto“ rechts; so beginnen beide Spalten mit einem Titel -->
	<div class="tl-cols"><div class="tl-col">
	<h2 class="tl-group-label">Über dich</h2>
	<div class="tl-acc">
		<ProfileSettings />

		<PulseSettings />
	</div>

	<h2 class="tl-group-label">In der App</h2>
	<div class="tl-acc">
		<Disclosure variant="teaser" id="studio" level={3} icon={Volume2} title="Im Studio" teaser={studioTeaser} flags={devFlag('studio')} bind:open={acc.studio}>
			<div class="list">
				<SettingRow title="Ton bei Pausen- und Timer-Ende" help="Kurzer Piepton, solange die Einheit offen ist. Im Hintergrund meldet sich die Mitteilung. Der Stummschalter am iPhone schaltet den Ton aus." checked={soundOn} onchange={(e) => toggleSound(e.currentTarget.checked)} />
				<SettingRow title="Vorwarnung 3 Sekunden vorher" help="Ein kurzer, tieferer Ton kurz vor dem Ende." checked={warnOn} disabled={!soundOn} onchange={(e) => toggleWarn(e.currentTarget.checked)} />
				{#if canSpeak}<SettingRow title="Ansage am Pausenende" help="Sagt die nächste Übung an, etwa über Kopfhörer, solange die Einheit offen ist." checked={speechOn} onchange={(e) => toggleSpeech(e.currentTarget.checked)} />{/if}
				<StudioExtras ontoast={(text, undo) => toast.show(text, undo)} />
			</div>
		</Disclosure>

		<GearSettings />

		<Disclosure variant="teaser" id="tipps" level={3} icon={Lightbulb} title="Tipps & Erfolge" teaser={tipsAccTeaser} bind:open={acc.tipps}>
			<h4 class="tl-group-label">Tipps</h4>
			{#if tipsLocked}
				<LockedNote text="Deine Tipp-Einstellungen sind verschlüsselt und auf diesem Gerät noch gesperrt. Bis dahin zeigt die App keine Tipps." />
			{:else}
			<div class="list">
				<SettingRow title="Tipps anzeigen" help="Höchstens ein Tipp je Seite, in der Einheit höchstens einer je Einheit." checked={tipsOn(tipsV)} onchange={(e) => (tipsV = setTipsOn(e.currentTarget.checked))} />
			</div>
			<Disclosure id="tipp-arten">
				{#snippet summary()}Welche Tipps?{' · '}<span class="sumv">{catsText}</span>{/snippet}
				<div class="list">
					{#each ACTIVE_TIP_CATS as c (c.key)}
						<SettingRow title={c.label} checked={catOn(tipsV, c.key)} disabled={!tipsOn(tipsV)} onchange={(e) => (tipsV = setCat(c.key, e.currentTarget.checked))} />
					{/each}
				</div>
			</Disclosure>
			{#if hiddenTips > 0}<button class="tl-textbtn" onclick={resetTips}>Ausgeblendete Tipps zurücksetzen ({hiddenTips})</button>{/if}
			{#if tipsMsg}<Message class="msg" kind="ok" text={tipsMsg} />{/if}
			<p class="mute tipsnote">Tipps erscheinen nur in der App, nie als Mitteilung. Jeder Tipp nennt seine Quelle unter dem i-Knopf.</p>
			{/if}
			<h4 class="tl-group-label erfolge-h" id="erfolge">Erfolge</h4>
			<div class="list">
				<SettingRow title="Erfolge zeigen" help="Serie auf Start, „Woche geschafft“, Meilensteine und Bestwerte in Gold. Aus: keine Feier und keine Meilensteine; Serie und Bestwerte stehen weiter im Verlauf. Gilt auf allen deinen Geräten." checked={showOn} onchange={(e) => toggleShow(e.currentTarget.checked)} />
			</div>
		</Disclosure>

		<NotifySettings />

		<Disclosure variant="teaser" id="darstellung" level={3} icon={Palette} title="Darstellung" teaser={appearanceSummary(themeV, modeV, modeNow, !!ownColors[themeV])} bind:open={acc.darstellung}>
			<div class="appearance">
				<h4 id="theme-label" class="tl-group-label">Theme</h4>
				<ThemePicker value={themeV} labelledby="theme-label" onchange={pickTheme} />
				<h4 id="mode-label" class="tl-group-label">Hell oder dunkel</h4>
				<Segment options={modeOptions} value={modeV} labelledby="mode-label" onchange={pickMode} />
				<p class="mute" aria-live="polite">{modeHelp}</p>
				<h4 class="tl-group-label">Farben</h4>
				<!-- erst offen rendern: die Farbzeilen rechnen beim Mounten (Disclosure rendert den Inhalt auch zugeklappt) -->
				{#if acc.darstellung}
					<ColorSettings theme={themeV} mode={modeNow} {toast} onchange={() => (ownColors = colorsPref())} />
				{/if}
			</div>
		</Disclosure>
	</div>

	</div><div class="tl-col">
	<h2 class="tl-group-label">Konto</h2>
	<div class="tl-acc">
		<Disclosure variant="teaser" id="anmeldung" level={3} icon={KeyRound} title="Anmeldung" teaser={email || 'E-Mail und Passwort'} flags={netFlag} bind:open={acc.anmeldung}>
			<div class="acct">
				<p class="mail"><span class="mute">E-Mail</span><b>{email}</b></p>
				{#if contact}
					<p class="mute">Die E-Mail-Adresse ändert vorerst der Betreiber. Bis dahin gilt die bisherige.</p>
					{#if contactMail}
						<a class="btn secondary" href={emailChangeHref(contact, email)} data-mail-change>Änderung beim Betreiber anfragen</a>
					{:else}
						<p class="mute">Kontakt: {contact}</p>
					{/if}
				{:else}
					<p class="mute">Die E-Mail-Adresse lässt sich hier noch nicht ändern.</p>
				{/if}
				<button class="secondary" disabled={!online} onclick={() => { pwMsg = ''; pwOpen = true; }}>Passwort ändern</button>
				<NetOnly verb="Passwort ändern" show={!online} />
				{#if pwMsg}<p class="mute" role="status"><OkText text={pwMsg} ok saved /></p>{/if}
				{#if canPasskey}<PasskeySettings {online} active={acc.anmeldung} />{/if}
			</div>
		</Disclosure>
		{#if inviteShown}
			<Disclosure variant="teaser" id="freunde" level={3} icon={Users} title="Freunde" teaser={inviteTeaser(inviteList, online)} flags={netFlag} bind:open={acc.freunde}>
				<InviteSettings {online} active={acc.freunde} bind:list={inviteList} />
			</Disclosure>
		{/if}
		<a class="tl-acc-link" id="verschluesselung" href="/einstellungen/sicherheit" data-vault={vaultSt}>
			<!-- Symbol je Stand wie auf der Seite selbst (Korrektur B2, B41) -->
			<span class="dc-icon" aria-hidden="true" data-icon={{ off: 'lock-open', needed: 'shield-exclamation-point', locked: 'lock' }[vaultSt] || 'shield-check'}>{#if vaultSt === 'off'}<LockOpen />{:else if vaultSt === 'needed'}<ShieldAlert />{:else if vaultSt === 'locked'}<LockIcon />{:else}<ShieldCheck />{/if}</span>
			<span class="dc-body"><span class="dc-title">Verschlüsselung</span><span class="dc-teaser">{vaultSummary(vaultSt, undefined, notesLocal)}</span></span>
			<ChevronRight class="dc-chev" aria-hidden="true" />
		</a>
		<Disclosure variant="teaser" id="datenschutz" level={3} icon={FileLock} title="Datenschutz" teaser={consentTeaser} bind:open={acc.datenschutz}>
			<ConsentSettings {toast} {online} active={acc.datenschutz} />
		</Disclosure>
		<Disclosure variant="teaser" id="daten" level={3} icon={Database} title="Daten" teaser="Alles als Datei · Einheiten und Körperdaten als CSV" flags={dataFlag} bind:open={acc.daten}>
			<JsonExport />
			<DataExport active={acc.daten} />
		</Disclosure>
		<!-- L-Z10: Melden auch als Zeile, öffnet dasselbe Sheet wie das Symbol oben -->
		<button type="button" class="tl-acc-link reportrow" aria-haspopup="dialog" data-report-row onclick={openReport}>
			<span class="dc-icon" aria-hidden="true"><MessageCircle /></span>
			<span class="dc-body"><span class="dc-title">Fehler oder Idee melden</span><span class="dc-teaser">Mit Bildschirmfoto, an den Betreiber</span></span>
			<ChevronRight class="dc-chev" aria-hidden="true" />
		</button>
		<a class="tl-acc-link" href="/ueber">
			<span class="dc-icon" aria-hidden="true"><Info /></span>
			<span class="dc-body"><span class="dc-title">Über die App</span><span class="dc-teaser">Stand, Datenschutz, Lizenzen, Bildnachweise</span></span>
			<ChevronRight class="dc-chev" aria-hidden="true" />
		</a>
		<Disclosure variant="teaser" id="konto-loeschen" level={3} icon={Trash} title="Konto löschen" teaser="Alles am Server und auf diesem Gerät" flags={netFlag} danger bind:open={acc['konto-loeschen']}>
			<div class="acct">
				<p>Löscht dein Konto mit allen Einheiten, Routinen, Körperdaten, Fotos und Einstellungen – am Server und auf diesem Gerät. Vorher kannst du unter „Daten“ alles als Datei sichern.</p>
				<button class="danger-out" disabled={!online} onclick={() => (delOpen = true)}>Konto löschen</button>
			</div>
		</Disclosure>
	</div>

	<button class="tl-textbtn logout" onclick={() => logout()} disabled={loggingOut}><LogOut aria-hidden="true" />Abmelden</button>
	</div></div>
</main>

<ConfirmSheet open={profGuard.open} title="Eingabe verwerfen?" text={unsavedFieldsText(profErr)} confirmLabel="Eingabe verwerfen" cancelLabel="Korrigieren" onconfirm={profGuard.confirm} onclose={fixProfile} />

<GearSheet open={!!gearFor} ex={gearFor} onclose={() => (gearFor = null)} />
<LoadRefReview exKey={reviewKey} {catalog} entries={reviewEntries} von="einstellungen" onsaved={reviewSaved} onclose={() => (reviewKey = '')} />
<ExercisePicker open={gearPick} mode="replace" title="Übung einrichten" exercises={catalog.exercises.filter(gearable)} uid={pb.authStore.record?.id || ''} onpick={pickGear} onclose={() => (gearPick = false)} />

<PasswordSheet open={pwOpen} {online} onclose={() => (pwOpen = false)} ondone={passwordDone} />
<DeleteAccountSheet open={delOpen} {online} onclose={() => (delOpen = false)} onexport={toExport} />

<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<!-- Prüfung 23. 12. 2026 (K-002): wartet etwas auf die Verschlüsselung, rät der Hinweis nicht mehr zum Warten aufs Netz -->
<LogoutSheet ask={logoutAsk} busy={loggingOut} onconfirm={() => logout(true)} onclose={() => (logoutAsk = null)} hint={(view) => (vaultHolds(view) ? (vaultSt === 'locked' ? 'Erst dieses Gerät entsperren, dann lädt die App alles von selbst hoch, sobald Netz da ist.' : 'Erst die Verschlüsselung einrichten, dann lädt die App alles von selbst hoch, sobald Netz da ist.') : '')}>
	{#snippet children(view)}
		{#if view.unsent && vaultSt !== 'off' && vaultSt !== 'open'}
			<!-- F-E4, Konzept 7.10: verschlüsselte Angaben gehen erst nach Einrichten bzw. Entsperren an den Server -->
			<p>{vaultSt === 'needed' ? 'Deine Angaben zu Körper und Gesundheit sind nur auf diesem Gerät gespeichert, bis du die Verschlüsselung einrichtest.' : 'Geänderte verschlüsselte Angaben lädt die App erst hoch, wenn dieses Gerät entsperrt ist.'}</p>
		{/if}
	{/snippet}
	{#snippet after(view)}
		{#if vaultHolds(view)}<a class="tl-textbtn" href="/einstellungen/sicherheit">{vaultSt === 'locked' ? 'Gerät entsperren' : 'Verschlüsselung einrichten'}</a>{/if}
	{/snippet}
</LogoutSheet>

<style>
	@media (max-width: 1067px) { .profcard + .tl-cols > .tl-col:first-child > .tl-group-label:first-child { margin-top: var(--section-gap); } }
	.profcard { margin-top: var(--section-head-gap); }
	.profcard .profico { width: 44px; height: 44px; display: grid; place-items: center; border-radius: var(--radius-control); background: var(--primary-soft); color: var(--primary-ink); }
	.profcard .dc-title { font-size: var(--fs-xl); }
	.tl-acc :global(.dc-content) { display: grid; gap: 12px; }
	.logout { margin: var(--section-gap) auto 0; color: var(--destructive-ink); }
	.logout :global(svg) { width: 18px; height: 18px; }
	.acct { display: grid; gap: 10px; }
	.acct p { margin: 0; font-size: var(--fs-md); }
	.acct .mail { display: grid; gap: 2px; }
	.acct .mail b { font-size: var(--fs-lg); overflow-wrap: anywhere; }
	.acct button { justify-self: start; }
	.tipsnote { margin: 0; font-size: var(--fs-md); }
	.erfolge-h { margin-top: 16px; }
	.list { padding: 0; }
	.reportrow { width: 100%; border: 0; border-top: 1px solid var(--border); border-radius: 0; background: transparent; box-shadow: none; text-align: left; justify-content: flex-start; font: inherit; }
	.appearance { display: grid; gap: 10px; }
	.appearance h4, .appearance p { margin: 0; }
	.appearance p { font-size: var(--fs-md); }
	.sumv { font-weight: 400; color: var(--muted-foreground); }
</style>
