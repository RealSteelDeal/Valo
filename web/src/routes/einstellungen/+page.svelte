<script>
	import { flushPhotosIfWaiting } from '$lib/photos';
	import { pendingPhotoCount } from '$lib/photoQueue';
	import OkText from '$lib/OkText.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { actionError } from '$lib/safeSend';
	import { readNotify, saveNotify, weeklyHint } from '$lib/notify';
	import { planSummary } from '$lib/schedule';
	import { pushSupport, permission, deviceEnabled, enablePush, disablePush, sendTest, refreshPush } from '$lib/push';
	import { localEnabled, localPermission, enableLocal, disableLocal, localTest } from '$lib/localNotify';
	import { readProfile, saveProfile, validateProfile, profileValues, profileField } from '$lib/profile';
	import { clearAccountData, accountCleared } from '$lib/account';
	import { flush, readOutbox } from '$lib/outbox';
	import { flushActivities, pendingActivities } from '$lib/activityOutbox';
	import { syncUserFields, pendingUserFields } from '$lib/userField';
	import { holder } from '$lib/gesture';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { dailyNeed } from '$lib/energy';
	import { saveEntry } from '$lib/body';
	import { cachedCatalog, loadCatalog, routines } from '$lib/data';
	import { hrSupported, scan, connect, disconnect, listen, savedDevice, saveDevice, seenMax, rememberSeenMax, hrZones, restingFrom, stopRecording, knownState } from '$lib/hr';
	import BeltStatus from '$lib/BeltStatus.svelte';
	import { live } from '$lib/live.svelte.js';
	import { healthSupported, healthEnabled, enableHealth, disableHealth, latestWeight, weightDiffers } from '$lib/health';
	import { MODE_CHOICES, modePref, resolvedMode, setMode } from '$lib/appearance';
	import { soundEnabled, warnEnabled, setSound, setWarn, unlockAudio, beep } from '$lib/sound';
	import { plates, PLATE_CHOICES, setAvailable, setPlateSetup } from '$lib/plates';
	import { coach, coachSummary } from '$lib/coach';
	import { toaster } from '$lib/toast.svelte.js';
	import UndoToast from '$lib/UndoToast.svelte';
	import HrImportSettings from '$lib/HrImportSettings.svelte';
	import { tipsState, TIP_CATS, setTipsOn, setCat, resetHidden, hiddenCount, tipsOn, catOn } from '$lib/tips';

	const TOGGLES = [
		['rest', 'Pausen- und Timer-Ende', 'Meldet sich, wenn die Satzpause, das Aufwärmen oder Zone 2 vorbei ist – auch bei gesperrtem Bildschirm.'],
		['reminder', 'Trainingserinnerung', 'Zur Uhrzeit im Trainingsplan, wenn an dem Tag noch keine Einheit erfasst ist.'],
		['upload', 'Upload-Hinweis', 'Wenn eine Einheit 12 Stunden nach dem Start noch nicht am Server ist.'],
		['weekly', 'Wochenrückblick', weeklyHint(pb.authStore.record)]
	];

	let n = $state(readNotify());
	let support = $state('ok');
	let perm = $state('default');
	let enabled = $state(false);
	let busy = $state(false);
	let msg = $state('');
	let saveState = $state('');
	let timer;
	let prof = $state(readProfile());
	let profState = $state(''); // 'speichert'/'ungültig' = noch nicht lokal gespeichert: kein Neuladen für ein Update (data-unsaved)
	let profTimer;
	const profErr = $derived(validateProfile(prof));
	const need = $derived(Object.keys(profErr).length ? null : dailyNeed(profileValues(prof)));
	const fmtK = (v) => Math.round(v).toLocaleString('de-AT');
	const profText = (st) => (st === 'speichert' ? 'Speichert …' : st === 'gespeichert' ? 'Gespeichert' : st === 'lokal' ? 'Auf dem Gerät gespeichert – wird übertragen, sobald Netz da ist.' : '');
	let profFrom = $state('body');
	// Nur geänderte Gewichts- oder Körperfettangaben kommen in den Verlauf – nicht jede Profiländerung (z. B. Ruhepuls).
	const bodyOf = (p) => { const v = profileValues(p); return { kg: v.weight_kg, fat: v.body_fat_pct }; };
	let savedBody = bodyOf(prof);
	function saveProfNow() {
		const snap = $state.snapshot(prof);
		saveProfile(snap);
		const now = bodyOf(snap);
		const changed = Object.fromEntries(Object.entries(now).filter(([k, v]) => v && v !== savedBody[k]));
		if (Object.keys(changed).length) saveEntry(new Date(), changed);
		savedBody = now;
	}
	let profGen = 0; // nur die letzte Änderung setzt den Status (ältere Uploads können später fertig werden)
	function profChanged(from = 'body') {
		profFrom = from;
		clearTimeout(profTimer);
		profTimer = null;
		const gen = ++profGen;
		if (Object.keys(validateProfile(prof)).length) { profState = 'ungültig'; return; }
		profState = 'speichert';
		profTimer = setTimeout(async () => {
			profTimer = null;
			saveProfNow();
			await profileField.sync();
			if (gen === profGen && profState === 'speichert') profState = profileField.pending() ? 'lokal' : 'gespeichert';
		}, 600);
	}

	const keepLogout = holder();
	let logoutAsk = $state(null);
	const logoutView = $derived(keepLogout(logoutAsk));
	let loggingOut = $state(false);
	async function logout(force = false) {
		loggingOut = true;
		if (profTimer) { clearTimeout(profTimer); profTimer = null; saveProfNow(); } // Eingabe der letzten 600 ms nicht verlieren
		if (!force) {
			await Promise.all([flush(), flushActivities(), flushPhotosIfWaiting(), syncUserFields()].map((p) => Promise.resolve(p).catch(() => {})));
			const waiting = readOutbox().length;
			const activities = pendingActivities();
			const photos = await pendingPhotoCount();
			const unsent = pendingUserFields() > 0;
			if (waiting || activities || photos || live.s || unsent) { logoutAsk = { waiting, activities, photos, running: !!live.s, unsent }; loggingOut = false; return; }
		}
		if (live.s?.hr) await stopRecording().catch(() => {}); // laufende Einheit fällt weg: Aufzeichnung beenden, Gurt trennen
		// Gerät abmelden, solange die Anmeldung noch gilt – sonst kämen die Meldungen dieses Kontos weiter.
		if (native()) await disableLocal().catch(() => {});
		else if (deviceEnabled()) await disablePush().catch(() => {});
		clearAccountData({ keepOwner: true });
		pb.authStore.clear();
		await accountCleared(); // Schlüssel der Verschlüsselung (tl-vault) und wartende Fotos (tl-photos) sind weg, bevor die Seite neu startet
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
			hrMsg = hrDenied ? '' : e?.message || 'Suche hat nicht geklappt.';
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
		let list = [];
		hrMsg = '';
		hrDenied = false;
		measuring = { left: REST_SEC, bpm: null, state: '', since: 0 };
		const restart = () => { list = []; measuring.since = 0; measuring.bpm = null; measuring.left = REST_SEC; };
		const un = await listen({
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
		});
		try {
			await connect(hrDev.id);
		} catch (e) {
			un();
			measuring = null;
			hrMsg = `Verbinden hat nicht geklappt: ${e?.message || 'unbekannter Fehler'}`;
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
	const weightHint = $derived(healthWeight && weightDiffers(healthWeight.kg, prof.weight_kg) ? healthWeight : null);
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
			healthMsg = e?.message || 'Hat nicht geklappt.';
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
	const planText = $derived(planSummary(n.plan, routines(catalog.templates)));

	// Darstellung (Gerätedaten, wirkt sofort über das Startskript; R3). Systemwechsel bei „Automatisch“ meldet „tl-mode“.
	let modeV = $state(modePref());
	let modeNow = $state(resolvedMode());
	const pickMode = (m) => { modeV = m; modeNow = setMode(m); };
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
	let plateCfg = $state(plates.get());
	// Spiegel des Trainingsprofils (userField ist nicht reaktiv)
	let coachV = $state(coach.get());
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
	const plateRows = $derived(Object.entries(plateCfg.ex).map(([key, v]) => ({ key, name: exName(key), ...v })).sort((a, b) => a.name.localeCompare(b.name, 'de')));
	function removePlates(row) {
		const prev = { base: row.base, sides: row.sides };
		plateCfg = setPlateSetup(row.key, null);
		toast.show(`${row.name} entfernt`, () => { plateCfg = setPlateSetup(row.key, prev); });
	}

	// Tipps (am Konto, users.tips): Hauptschalter, Kategorien, Ausgeblendete zurücksetzen.
	let tipsV = $state(tipsState.get());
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

	async function persist() {
		saveState = 'speichert';
		try {
			await saveNotify($state.snapshot(n));
			saveState = 'gespeichert';
			refreshPush();
		} catch {
			saveState = 'fehler';
		}
	}
	function changed() {
		clearTimeout(timer);
		saveState = 'speichert';
		timer = setTimeout(persist, 500);
	}

	async function run(fn, ok) {
		busy = true;
		msg = '';
		try {
			const r = await fn();
			msg = ok(r);
		} catch (e) {
			const m = e?.message || '';
			msg = m === 'denied' ? 'Benachrichtigungen wurden abgelehnt.' : m === 'dismissed' ? 'Keine Erlaubnis erteilt.' : actionError(e);
		}
		busy = false;
		refreshStatus();
	}
	const native = () => support === 'native';
	const enable = () => run(native() ? enableLocal : enablePush, () => 'Aktiviert. Sende dir zum Prüfen eine Test-Meldung.');
	const disable = () => run(native() ? disableLocal : disablePush, () => 'Auf diesem Gerät ausgeschaltet.');
	const test = () => run(native() ? localTest : sendTest, (r) => (native() ? 'Kommt in 3 Sekunden – App dafür ruhig schließen.' : `Gesendet an ${r.sent} ${r.sent === 1 ? 'Gerät' : 'Geräte'}.`));

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		refreshStatus();
		const sync = () => {
			if (saveState !== 'speichert') n = readNotify();
			if (profState !== 'speichert' && profState !== 'ungültig') { prof = readProfile(); savedBody = bodyOf(prof); }
		};
		const un = pb.authStore.onChange(sync);
		const unProf = profileField.on(() => {
			sync();
			if (profState === 'lokal' && !profileField.pending()) profState = 'gespeichert';
		});
		profileField.sync();
		pb.collection('users').authRefresh().then(sync).catch(() => {});
		pb.collection('sessions').getList(1, 1, { sort: '-hr_max', fields: 'hr_max' })
			.then((r) => { rememberSeenMax(r.items[0]?.hr_max); seen = seenMax(); })
			.catch(() => {});
		if (healthOn) loadWeight();
		loadCatalog().then((c) => (catalog = c)).catch(() => {});
		const unPlates = plates.on((v) => (plateCfg = v));
		plates.sync();
		const unCoach = coach.on((v) => (coachV = v));
		coach.sync();
		const unTips = tipsState.on((v) => (tipsV = v));
		tipsState.sync();
		const onMode = () => { modeV = modePref(); modeNow = resolvedMode(); };
		window.addEventListener('tl-mode', onMode);
		if (location.hash === '#studio' || location.hash === '#tipps' || location.hash === '#darstellung') document.getElementById(location.hash.slice(1))?.scrollIntoView();
		return () => { window.removeEventListener('tl-mode', onMode); un(); unProf(); unPlates(); unCoach(); unTips(); toast.clear(); clearTimeout(timer); clearTimeout(profTimer); stopMeasure?.(false); };
	});
	import User from '@lucide/svelte/icons/user';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import SunMoon from '@lucide/svelte/icons/sun-moon';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import Heart from '@lucide/svelte/icons/heart';
	import Bell from '@lucide/svelte/icons/bell';
	import BellRing from '@lucide/svelte/icons/bell-ring';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import Palette from '@lucide/svelte/icons/palette';
	import Info from '@lucide/svelte/icons/info';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Segment from '$lib/Segment.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import Chip from '$lib/Chip.svelte';
	import Message from '$lib/Message.svelte';

	const SEX = [{ key: 'm', label: 'Mann' }, { key: 'f', label: 'Frau' }];
</script>

<main>
	<PageHeader title="Einstellungen" />

	<section>
		<SectionTitle icon={CalendarDays} title="Training" />
		<a class="btn planlink" href="/plan"><span><b>Routinen & Wochenplan</b><small>{planText || 'Kein Trainingstag geplant'}</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
		<a class="btn planlink" href="/einstellungen/training"><span><b>Trainingsprofil</b><small>{coachSummary(coachV)}</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
		<p class="mute intro after">Das Trainingsprofil nutzen Plan-Check, Tipps und Planvorschlag. Es bleibt an deinem Konto; Einschränkungen gehen nie in Mitteilungen, CSV oder Apple Health.</p>
	</section>

	<section id="darstellung">
		<SectionTitle icon={Palette} title="Darstellung" />
		<div class="card appearance">
			<h3 id="mode-label" class="tl-group-label">Hell oder dunkel</h3>
			<Segment options={modeOptions} value={modeV} labelledby="mode-label" onchange={pickMode} />
			<p class="mute" aria-live="polite">{modeHelp}</p>
		</div>
	</section>

	<section>
		<SectionTitle icon={User} title="Körperprofil" intro="Für Grundumsatz, Kalorien und BMI. Bleibt an deinem Konto, alle Geräte rechnen gleich. Gewicht und Körperfett landen auch im Verlauf unter „Körper“." />
		<div class="card profile" data-unsaved={profState === 'speichert' || profState === 'ungültig' ? '' : undefined}>
			<div class="field">
				<span>Geschlecht</span>
				<Segment options={SEX} value={prof.sex} label="Geschlecht" onchange={(v) => { prof.sex = v; profChanged(); }} />
			</div>
			<div class="pgrid">
				<label>Geburtsjahr <input inputmode="numeric" bind:value={prof.birth_year} oninput={() => profChanged()} aria-invalid={!!profErr.birth_year} placeholder="z. B. 1990" />{#if profErr.birth_year}<small class="perr">{profErr.birth_year}</small>{/if}</label>
				<label>Gewicht (kg) <input inputmode="decimal" bind:value={prof.weight_kg} oninput={() => profChanged()} aria-invalid={!!profErr.weight_kg} />{#if profErr.weight_kg}<small class="perr">{profErr.weight_kg}</small>{/if}</label>
				<label>Körperfett (%) <input inputmode="decimal" bind:value={prof.body_fat_pct} oninput={() => profChanged()} aria-invalid={!!profErr.body_fat_pct} placeholder="optional" />{#if profErr.body_fat_pct}<small class="perr">{profErr.body_fat_pct}</small>{/if}</label>
				<label>Größe (cm) <input inputmode="numeric" bind:value={prof.height_cm} oninput={() => profChanged()} aria-invalid={!!profErr.height_cm} placeholder="optional" />{#if profErr.height_cm}<small class="perr">{profErr.height_cm}</small>{/if}</label>
			</div>
			<p class="save" aria-live="polite"><OkText text={profFrom === 'body' ? profText(profState) : ''} ok={profState === 'gespeichert'} /></p>
			{#if need}
				<div class="need" role="status">
					<div><span class="k">Grundumsatz</span><b>≈ {fmtK(need.bmr)} kcal</b><small>± {need.see} kcal je Tag</small></div>
					<div><span class="k">Alltag ohne Training</span><b>{fmtK(need.low)}–{fmtK(need.high)} kcal</b><small>An Trainingstagen kommen die aktiven Trainings-kcal dazu.</small></div>
				</div>
			{:else}
				<p class="mute">Geschlecht, Geburtsjahr und Gewicht eintragen, dann rechnet die App Grundumsatz und Trainings-kcal.</p>
			{/if}
			<Disclosure summary="Wie wird gerechnet?">
				<ul class="method">
					<li><b>Grundumsatz</b> nach Schofield aus Geschlecht, Alter und Gewicht (FAO/WHO/UNU 2004, Tabelle 5.2), mit dem dort angegebenen Standardfehler.</li>
					<li><b>Alltag ohne Training:</b> Grundumsatz × 1,40–1,53 – Untergrenze „sitzend/leicht aktiv“ (Tabelle 5.3) bis zum FAO-Beispiel Büroarbeit (Tabelle 5.1).</li>
					<li><b>Training:</b> MET-Werte des 2024 Adult Compendium je Aktivität und Intensität (Watt, km/h, Steigung). Angezeigt werden <b>aktive</b> kcal: Brutto minus dein Grundumsatz in derselben Zeit. Ohne Intensitätsangabe wird ein Bereich gezeigt. Liegt dein Tempo oder deine Wattzahl zwischen zwei Einträgen, nimmt die App den niedrigeren; Steigung auf dem Laufband rechnet sie wie Bergaufgehen. Diese Zuordnung ist eine Setzung der App.</li>
					<li><b>Körperfett</b> wird gespeichert, fließt aber noch nicht ein: Die dafür nötige Formel (fettfreie Masse) ist noch nicht am Original geprüft.</li>
					<li>Alle Werte sind Schätzungen. Auch Sportuhren liegen in Vergleichsstudien oft deutlich daneben, meist zu hoch.</li>
				</ul>
			</Disclosure>
		</div>
	</section>


	<section>
		<SectionTitle icon={HeartPulse} title="Puls" intro="Für Zone 2 in der Einheit. Der Bereich ist eine Orientierung, entscheidend ist der Sprechtest." />
		<div class="card profile">
			<div class="pgrid two">
				<label>Ruhepuls (/min) <input inputmode="numeric" bind:value={prof.hr_rest} oninput={() => profChanged('hr')} aria-invalid={!!profErr.hr_rest} placeholder="optional" />{#if profErr.hr_rest}<small class="perr">{profErr.hr_rest}</small>{/if}</label>
				<label>HFmax (/min) <input inputmode="numeric" bind:value={prof.hr_max} oninput={() => profChanged('hr')} aria-invalid={!!profErr.hr_max} placeholder={zones && !prof.hr_max ? `≈ ${zones.max}` : 'optional'} />{#if profErr.hr_max}<small class="perr">{profErr.hr_max}</small>{/if}</label>
			</div>
			<p class="save" aria-live="polite"><OkText text={profFrom === 'hr' ? profText(profState) : ''} ok={profState === 'gespeichert'} /></p>
			{#if zones}
				<div class="need" role="status">
					<div><span class="k">Zone 2</span><b>{zones.z2[0]}–{zones.z2[1]} /min</b><small>HFmax {zones.max} ({zones.source}){zones.rest ? ` · Ruhepuls ${zones.rest}` : ''} · nach {zones.method}</small></div>
				</div>
			{:else}
				<p class="mute">Geburtsjahr (oder HFmax) eintragen, dann berechnet die App Zone 2.</p>
			{/if}
			<Disclosure summary="Wie wird Zone 2 berechnet?">
				<ul class="method">
					<li><b>HFmax</b> geschätzt nach Tanaka (2001): 208 − 0,7 × Alter. Einzelne Menschen weichen um etwa ±11 Schläge ab. Misst der Gurt in einer Einheit mehr (Mittel über 5 s, damit Ausreißer nicht zählen), gilt der gemessene Wert. Eine eigene Angabe, etwa aus einem Belastungstest, hat Vorrang.</li>
					<li><b>Zone 2</b> = moderater Bereich nach ACSM: mit Ruhepuls 40–59 % der Herzfrequenzreserve (Karvonen), sonst 64–76 % der HFmax. Diese Prozentwerte stammen aus Sekundärquellen und sind nicht am Original geprüft.</li>
					<li><b>Ruhepuls</b> morgens nach dem Aufwachen messen – oder mit dem Gurt: 2 Minuten ruhig sitzen, die App nimmt das niedrigste 30-Sekunden-Mittel.</li>
					<li><b>Sprechtest:</b> In Zone 2 kannst du in ganzen Sätzen reden, aber nicht singen. Passt das nicht zum Bereich, gilt dein Gefühl.</li>
				</ul>
			</Disclosure>
			{#if hrOk}
				<div class="belt" id="pulsgurt">
					<h3 class="tl-group-label">Pulsgurt</h3>
					{#if measuring}
						{#if measuring.since}
							<p role="status"><b>Ruhig sitzen …</b> noch {measuring.left} s · {measuring.bpm ?? '–'} /min</p>
						{:else}
							<p class="mute">Die 2 Minuten beginnen mit dem ersten Messwert.</p>
							<BeltStatus status={measuring.state} />
						{/if}
						<button onclick={() => stopMeasure?.(false)}>Abbrechen</button>
					{:else if hrDev}
						<p class="on"><span class="dot" aria-hidden="true"></span>{hrDev.name}</p>
						<div class="row-btns">
							<button onclick={measureRest} disabled={!!live.s}>Ruhepuls messen</button>
							<button onclick={forget}>Gurt entfernen</button>
						</div>
						{#if live.s}<p class="mute">Während einer laufenden Einheit nicht möglich.</p>{/if}
					{:else}
						<p class="mute">Brustgurt mit Bluetooth (z. B. Polar H10): Puls über die ganze Einheit, auch bei gesperrtem Bildschirm.</p>
						<button class={['wide', !hrDenied && 'primary']} onclick={findBelt} disabled={scanning}>{scanning ? 'Suche läuft …' : 'Pulsgurt koppeln'}</button>
						{#if found?.length}
							<ul class="found">
								{#each found as d (d.id)}<li><button onclick={() => choose(d)}>{d.name}</button></li>{/each}
							</ul>
						{/if}
					{/if}
					{#if hrMsg}<Message class="msg" text={hrMsg} />{/if}
					{#if hrDenied}<BeltStatus status="unauthorized" />{/if}
				</div>
			{/if}
		</div>
	</section>

	<HrImportSettings />

	{#if healthOk}
		<section>
			<SectionTitle icon={Heart} title="Apple Health" />
			<div class="card device">
				{#if healthOn}
					<p class="on"><span class="dot" aria-hidden="true"></span>Verbunden</p>
					<p class="mute">Gespeicherte Einheiten kommen als Workout mit Dauer, geschätzten aktiven kcal und – mit Gurt – Pulsverlauf in Health. Spätere Änderungen oder Löschen hier erreichen Health nicht.</p>
					{#if weightHint}
						<p role="status">Health: <b>{String(weightHint.kg).replace('.', ',')} kg</b> vom {weightHint.date.toLocaleDateString('de-AT')} · Profil: {prof.weight_kg || '–'} kg</p>
						<button class="primary" onclick={takeWeight}>Gewicht übernehmen</button>
					{/if}
					<button onclick={disconnectHealth}>Health trennen</button>
				{:else}
					<p>Einheiten nach dem Speichern als Workout in Health eintragen (Trainings- und Bewegungsring) und das Gewicht aus Health fürs Profil vorschlagen.</p>
					<button class="primary wide" onclick={connectHealth}>Mit Health verbinden</button>
				{/if}
				{#if healthMsg}<Message class="msg" text={healthMsg} />{/if}
			</div>
		</section>
	{/if}

	<section id="studio">
		<SectionTitle icon={Volume2} title="Im Studio" />
		<div class="card list">
			<SettingRow title="Ton bei Pausen- und Timer-Ende" help="Kurzer Piepton, solange die Einheit offen ist. Im Hintergrund meldet sich die Mitteilung. Der Stummschalter am iPhone schaltet den Ton aus." checked={soundOn} onchange={(e) => toggleSound(e.currentTarget.checked)} />
			<SettingRow title="Vorwarnung 3 Sekunden vorher" help="Ein kurzer, tieferer Ton kurz vor dem Ende." checked={warnOn} disabled={!soundOn} onchange={(e) => toggleWarn(e.currentTarget.checked)} />
		</div>
		<div class="card plates">
			<h3 id="plates-avail" class="tl-group-label">Verfügbare Scheiben</h3>
			<p class="mute">Für den Scheibenrechner: Antippen wählt ab oder dazu (kg je Scheibe).</p>
			<div class="pchips" role="group" aria-labelledby="plates-avail">
				{#each PLATE_CHOICES as p (p)}
					{@const on = plateCfg.avail.includes(p)}
					<Chip pressed={on} label="{fmtKg(p)} kg" aria-disabled={on && plateCfg.avail.length === 1 ? 'true' : undefined} onclick={() => togglePlate(p)}>{fmtKg(p)}</Chip>
				{/each}
			</div>
			{#if plateHint}<Message class="msg" text={plateHint} />{/if}
			<h3 class="tl-group-label">Scheiben-Übungen</h3>
			{#if plateRows.length}
				<ul class="prows">
					{#each plateRows as r (r.key)}
						<li><span><b>{r.name}</b><small>Leergewicht {fmtKg(r.base)} kg · {r.sides === 1 ? 'eine Seite' : 'beide Seiten'}</small></span><button aria-label="Scheibenrechner für {r.name} entfernen" onclick={() => removePlates(r)}>Entfernen</button></li>
					{/each}
				</ul>
			{:else}
				<p class="mute">Noch keine. Einrichten in der Einheit über „Letztes Mal“ bei einer Übung.</p>
			{/if}
		</div>
	</section>

	<section id="tipps">
		<SectionTitle icon={Lightbulb} title="Tipps" />
		<div class="card list">
			<SettingRow title="Tipps anzeigen" help="Höchstens ein Tipp je Seite, in der Einheit höchstens einer je Einheit." checked={tipsOn(tipsV)} onchange={(e) => (tipsV = setTipsOn(e.currentTarget.checked))} />
			{#each TIP_CATS as c (c.key)}
				<SettingRow title={c.label} checked={catOn(tipsV, c.key)} disabled={!tipsOn(tipsV)} onchange={(e) => (tipsV = setCat(c.key, e.currentTarget.checked))} />
			{/each}
		</div>
		{#if hiddenTips > 0}<button class="linkbtn" onclick={resetTips}>Ausgeblendete Tipps zurücksetzen ({hiddenTips})</button>{/if}
		{#if tipsMsg}<Message class="msg" kind="ok" text={tipsMsg} />{/if}
		<p class="mute tipsnote">Tipps erscheinen nur in der App, nie als Mitteilung. Jeder Tipp nennt seine Quelle unter dem i-Knopf.</p>
	</section>

	<section>
		<SectionTitle icon={Bell} title={'Benachrich\u00adtigungen auf diesem Gerät'} />
		<div class="card device">
			{#if support === 'install'}
				<p><b>Erst installieren.</b> Auf dem iPhone kommen Benachrichtigungen nur bei der installierten App an:</p>
				<ol>
					<li>In Safari unten auf <b>Teilen</b> tippen.</li>
					<li><b>Zum Home-Bildschirm</b> wählen.</li>
					<li>Die App vom Home-Bildschirm öffnen und hier aktivieren.</li>
				</ol>
			{:else if support === 'none'}
				<p>Dieser Browser unterstützt keine Push-Benachrichtigungen.</p>
			{:else if perm === 'denied'}
				<p><b>Blockiert.</b> Erlauben unter iOS-Einstellungen → Mitteilungen → Trainingslog, dann hier erneut aktivieren.</p>
				{#if enabled && support === 'native'}<button onclick={disable}>Ausschalten</button>{/if}
			{:else if enabled}
				<p class="on"><span class="dot" aria-hidden="true"></span>Aktiv auf diesem Gerät</p>
				<div class="row-btns">
					<button class="primary" disabled={busy} onclick={test}>Test senden</button>
					<button disabled={busy} onclick={disable}>Ausschalten</button>
				</div>
			{:else}
				<p>Pausen-Ende, Erinnerungen und Wochenrückblick als Mitteilung aufs Handy.</p>
				{#if support === 'native'}<p class="mute">Die App plant die Mitteilungen direkt am iPhone, auch ohne Netz. Ist die Web-App auf diesem iPhone ebenfalls mit Mitteilungen aktiv, dort ausschalten – sonst kommen Erinnerungen doppelt.</p>{/if}
				<button class="primary wide" disabled={busy} onclick={enable}>Benachrichtigungen aktivieren</button>
			{/if}
			{#if msg}<Message class="msg" text={msg} />{/if}
		</div>
	</section>

	<section>
		<SectionTitle icon={BellRing} title="Was soll sich melden?" />
		<div class="card list">
			{#each TOGGLES as [key, label, hint] (key)}
				<SettingRow title={label} help={hint} bind:checked={n[key]} onchange={changed} />
			{/each}
		</div>
		<p class="save" class:err={saveState === 'fehler'} aria-live="polite">
			<OkText text={saveState === 'speichert' ? 'Speichert …' : saveState === 'gespeichert' ? 'Gespeichert' : saveState === 'fehler' ? 'Nicht gespeichert – kein Netz? Änderung später wiederholen.' : ''} ok={saveState === 'gespeichert'} />
		</p>
	</section>

	<section>
		<SectionTitle icon={Info} title="Über die App" />
		<a class="btn planlink" href="/datenschutz"><span><b>Datenschutz</b><small>Was gespeichert wird und deine Rechte</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
		<a class="btn planlink" href="/ueber"><span><b>Stand, Betreiber und Lizenzen</b><small>Version, Kontakt, Schriften und Bibliotheken</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
		<a class="btn planlink" href="/einstellungen/bildnachweise"><span><b>Bildnachweise</b><small>Herkunft und Lizenzen der Übungsbilder</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
	</section>

	<button class="logout" onclick={() => logout()} disabled={loggingOut}><LogOut aria-hidden="true" />Abmelden</button>
</main>

<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<BottomSheet open={!!logoutAsk} onclose={() => (logoutAsk = null)} title="Trotzdem abmelden?">
	{#if logoutView}
		<p>Auf diesem Gerät ist noch etwas, das nicht am Server liegt:</p>
		<ul class="unsent">
			{#if logoutView.waiting}<li>{logoutView.waiting === 1 ? 'eine gespeicherte Einheit' : `${logoutView.waiting} gespeicherte Einheiten`}</li>{/if}
			{#if logoutView.activities}<li>{logoutView.activities === 1 ? 'eine gespeicherte Aktivität' : `${logoutView.activities} gespeicherte Aktivitäten`}</li>{/if}
			{#if logoutView.photos}<li>{logoutView.photos === 1 ? 'ein Fortschrittsfoto' : `${logoutView.photos} Fortschrittsfotos`}</li>{/if}
			{#if logoutView.running}<li>die laufende Einheit</li>{/if}
			{#if logoutView.unsent}<li>Änderungen an Profil, Gewicht, Notizen oder Wochen-Soll</li>{/if}
		</ul>
		<p>Beim Abmelden wird das gelöscht und lässt sich nicht zurückholen. Gespeichertes lädt die App von selbst hoch, sobald Netz da ist – dann erst abmelden.</p>
		<button class="danger" onclick={() => logout(true)} disabled={loggingOut}>Abmelden und löschen</button>
		<button onclick={() => (logoutAsk = null)}>Abbrechen</button>
	{/if}
</BottomSheet>

<style>
	.planlink { width: 100%; justify-content: space-between; text-align: left; min-height: var(--row-min-sub); padding: 8px var(--card-pad); gap: 10px; }
	.planlink + .planlink { margin-top: 8px; }
	.planlink span:first-child { display: grid; }
	.planlink small { font-weight: 400; color: var(--mute); font-size: 13px; }
	.planlink span:last-child { font-size: 24px; color: var(--mute); }
	.logout { margin-top: var(--section-gap); background: transparent; color: var(--mute); width: 100%; }
	.unsent { margin: 0; padding-left: 20px; display: grid; gap: 4px; }
	section { margin-top: var(--section-gap); }
	.planlink :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.logout { gap: 6px; }
	.logout :global(svg) { width: 18px; height: 18px; }
	.device { display: grid; gap: 10px; }
	.device p, .device ol { margin: 0; }
	.device ol { padding-left: 22px; display: grid; gap: 4px; }
	.on { display: flex; align-items: center; gap: 8px; font-weight: 600; }
	.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success); }
	.row-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.wide { width: 100%; min-height: 52px; font-size: 17px; }
	.linkbtn { margin-top: 8px; min-height: 44px; padding: 0 4px; border: 0; background: transparent; color: var(--info-ink); font-weight: 600; }
	.tipsnote { margin: 8px 2px 0; font-size: 14px; }
	.list { padding: 4px 14px; }
	.intro.after { margin: 8px 0 0; }
	.profile { display: grid; gap: 12px; }
	.profile .field { display: grid; gap: 6px; font-size: 15px; }
	.pgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
	.pgrid.two { grid-template-columns: 1fr 1fr; }
	.belt { display: grid; gap: 10px; border-top: 1px solid var(--line); padding-top: 12px; }
	.belt p, .belt h3 { margin: 0; }
	.found { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.found button { width: 100%; min-height: 48px; text-align: left; }
	.pgrid label { display: grid; gap: 4px; font-size: 13px; color: var(--mute); align-content: start; }
	.pgrid input { width: 100%; text-align: center; font-weight: 600; color: var(--ink); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.perr { color: var(--destructive-ink); font-size: 12px; }
	.profile .save { margin: 0; min-height: 0; }
	.need { display: grid; gap: 10px; background: var(--soft); border-radius: var(--radius-control); padding: 10px 12px; }
	.need div { display: grid; }
	.need .k { font-size: 13px; color: var(--mute); }
	.need b { font-size: 18px; }
	.need small { font-size: 13px; color: var(--mute); }
	.method { margin: 0; padding-left: 20px; display: grid; gap: 6px; font-size: 14px; }
	.save { min-height: 22px; margin: 8px 2px 0; font-size: 14px; color: var(--mute); }
	.save.err { color: var(--destructive-ink); }
	.appearance { display: grid; gap: 10px; }
	.appearance h3, .appearance p { margin: 0; }
	.appearance p { font-size: 14px; }
	.plates { display: grid; gap: 8px; margin-top: 10px; }
	.plates h3 { margin: 4px 0 0; }
	.plates h3:not(:first-child) { margin-top: 12px; }
	.plates p { margin: 0; font-size: 14px; }
	.pchips { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 6px; }
	.pchips :global(.tl-chip) { padding: 0 2px; font-size: 16px; font-variant-numeric: tabular-nums; }
	.pchips :global(.tl-chip[aria-disabled='true']) { opacity: .7; }
	.prows { list-style: none; margin: 0; padding: 0; display: grid; }
	.prows li { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 56px; }
	.prows li + li { border-top: 1px solid var(--line); }
	.prows span { display: grid; min-width: 0; }
	.prows b { font-size: 16px; overflow-wrap: anywhere; }
	.prows small { font-size: 13px; color: var(--mute); }
	.prows button { flex: none; background: transparent; color: var(--destructive-ink); }
</style>
