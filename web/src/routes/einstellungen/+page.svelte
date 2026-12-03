<script>
	import OkText from '$lib/OkText.svelte';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { readNotify, saveNotify, sortPlan, nextFreeDay, WEEKDAYS, KINDS } from '$lib/notify';
	import { pushSupport, permission, deviceEnabled, enablePush, disablePush, sendTest, refreshPush } from '$lib/push';
	import { localEnabled, localPermission, enableLocal, disableLocal, localTest } from '$lib/localNotify';
	import { readProfile, saveProfile, validateProfile, profileValues, profileField } from '$lib/profile';
	import { clearAccountData } from '$lib/account';
	import { flush, readOutbox } from '$lib/outbox';
	import { syncUserFields, pendingUserFields } from '$lib/userField';
	import { holder } from '$lib/gesture';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { dailyNeed } from '$lib/energy';
	import { saveEntry } from '$lib/body';
	import { cachedCatalog, loadCatalog, planTemplates } from '$lib/data';
	import { cachedPhaseLog, onPhaseLog, phaseAt, setPhase, syncPhaseLog, phasePending } from '$lib/phase';
	import { hrSupported, scan, connect, disconnect, listen, savedDevice, saveDevice, seenMax, rememberSeenMax, hrZones, restingFrom, stopRecording } from '$lib/hr';
	import { live } from '$lib/live.svelte.js';
	import { healthSupported, healthEnabled, enableHealth, disableHealth, latestWeight, weightDiffers } from '$lib/health';

	const TOGGLES = [
		['rest', 'Pausen- und Timer-Ende', 'Meldet sich, wenn die Satzpause, das Aufwärmen oder Zone 2 vorbei ist – auch bei gesperrtem Bildschirm.'],
		['reminder', 'Trainingserinnerung', 'Zur Uhrzeit im Trainingsplan, wenn an dem Tag noch keine Einheit erfasst ist.'],
		['upload', 'Upload-Hinweis', 'Wenn eine Einheit 12 Stunden nach dem Start noch nicht am Server ist.'],
		['weekly', 'Wochenrückblick', 'Sonntag um 19:00: Krafttage, Zone 2 und Schulter der Woche.']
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
	let profState = $state('');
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
			await Promise.all([flush(), syncUserFields(), syncPhaseLog()].map((p) => p.catch(() => {})));
			const waiting = readOutbox().length;
			const unsent = pendingUserFields() > 0 || phasePending();
			if (waiting || live.s || unsent) { logoutAsk = { waiting, running: !!live.s, unsent }; loggingOut = false; return; }
		}
		if (live.s?.hr) await stopRecording().catch(() => {}); // laufende Einheit fällt weg: Aufzeichnung beenden, Gurt trennen
		// Gerät abmelden, solange die Anmeldung noch gilt – sonst kämen die Meldungen dieses Kontos weiter.
		if (native()) await disableLocal().catch(() => {});
		else if (deviceEnabled()) await disablePush().catch(() => {});
		clearAccountData({ keepOwner: true });
		pb.authStore.clear();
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
	let measuring = $state(null);
	let stopMeasure = null;

	async function findBelt() {
		scanning = true;
		hrMsg = '';
		found = null;
		try {
			found = await scan(8);
			if (!found.length) hrMsg = 'Kein Gurt gefunden. Gurt anlegen, Elektroden anfeuchten und noch einmal suchen.';
		} catch (e) {
			hrMsg = e?.message || 'Suche hat nicht geklappt.';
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
	// Ruhepuls: 2 min ruhig sitzen, niedrigstes 30-s-Mittel.
	async function measureRest() {
		const list = [];
		const started = Date.now();
		hrMsg = '';
		measuring = { left: REST_SEC, bpm: null };
		const un = await listen({ onHr: (e) => { list.push(e); if (measuring) measuring.bpm = e.bpm; } });
		await connect(hrDev.id);
		const iv = setInterval(() => {
			const left = REST_SEC - Math.floor((Date.now() - started) / 1000);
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
	let phaseLog = $state(cachedPhaseLog());
	const phaseKey = $derived(phaseAt(phaseLog, new Date()));
	const kraftTpl = $derived(planTemplates(catalog.templates).find((t) => t.phases?.length));
	const pickPhase = (k) => (phaseLog = setPhase(k));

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

	function addDay() {
		n.plan = sortPlan([...n.plan, { day: nextFreeDay(n.plan), time: '16:00', kind: 'kraft' }]);
		changed();
	}
	function removeDay(i) {
		n.plan = n.plan.filter((_, j) => j !== i);
		changed();
	}
	function resort() {
		n.plan = sortPlan(n.plan);
		changed();
	}

	async function run(fn, ok) {
		busy = true;
		msg = '';
		try {
			const r = await fn();
			msg = ok(r);
		} catch (e) {
			const m = e?.message || '';
			msg = m === 'denied' ? 'Benachrichtigungen wurden abgelehnt.' : m === 'dismissed' ? 'Keine Erlaubnis erteilt.' : `Hat nicht geklappt: ${e?.response?.message || m || 'kein Netz?'}`;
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
		const unPhase = onPhaseLog((log) => (phaseLog = log));
		return () => { un(); unProf(); unPhase(); clearTimeout(timer); clearTimeout(profTimer); stopMeasure?.(false); };
	});
	import CalendarRange from '@lucide/svelte/icons/calendar-range';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import User from '@lucide/svelte/icons/user';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Heart from '@lucide/svelte/icons/heart';
	import Bell from '@lucide/svelte/icons/bell';
	import BellRing from '@lucide/svelte/icons/bell-ring';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import X from '@lucide/svelte/icons/x';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Plus from '@lucide/svelte/icons/plus';
</script>

<main>
	<header>
		<h1>Einstellungen</h1>
	</header>

	{#if kraftTpl}
		<section>
			<h2 class="sec"><CalendarRange aria-hidden="true" />Trainingsphase</h2>
			<p class="mute intro">Gilt ab dem Montag dieser Woche, auf allen Geräten. Vergangene Wochen behalten ihr Soll.</p>
			<div class="seg" role="radiogroup" aria-label="Trainingsphase">
				{#each kraftTpl.phases as p (p.key)}
					<button role="radio" aria-checked={phaseKey === p.key} aria-pressed={phaseKey === p.key} onclick={() => pickPhase(p.key)}>
						<b>{p.label}</b><small>{p.sets} Sätze · {p.cardio_min} min Zone 2</small>
					</button>
				{/each}
			</div>
		</section>
	{/if}

	<section>
		<h2 class="sec"><ListChecks aria-hidden="true" />Plan</h2>
		<a class="btn planlink" href="/plan"><span><b>Übungen und Sätze anpassen</b><small>Übungen tauschen oder ergänzen, Sätze, Wiederholungen, Pausen, Phasen</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
	</section>

	<section>
		<h2 class="sec"><User aria-hidden="true" />Körperprofil</h2>
		<p class="mute intro">Für Grundumsatz, Kalorien und BMI. Bleibt an deinem Konto, alle Geräte rechnen gleich. Gewicht und Körperfett landen auch im Verlauf unter „Körper“.</p>
		<div class="card profile">
			<div class="field">
				<span>Geschlecht</span>
				<div class="seg2" role="radiogroup" aria-label="Geschlecht">
					{#each [['m', 'Mann'], ['f', 'Frau']] as [v, l] (v)}
						<button role="radio" aria-checked={prof.sex === v} aria-pressed={prof.sex === v} onclick={() => { prof.sex = v; profChanged(); }}>{l}</button>
					{/each}
				</div>
			</div>
			<div class="pgrid">
				<label>Geburtsjahr <input inputmode="numeric" bind:value={prof.birth_year} oninput={() => profChanged()} aria-invalid={!!profErr.birth_year} placeholder="z. B. 1985" />{#if profErr.birth_year}<small class="perr">{profErr.birth_year}</small>{/if}</label>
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
			<details>
				<summary>Wie wird gerechnet?</summary>
				<ul class="method">
					<li><b>Grundumsatz</b> nach Schofield aus Geschlecht, Alter und Gewicht (FAO/WHO/UNU 2004, Tabelle 5.2), mit dem dort angegebenen Standardfehler.</li>
					<li><b>Alltag ohne Training:</b> Grundumsatz × 1,40–1,53 – Untergrenze „sitzend/leicht aktiv“ (Tabelle 5.3) bis zum FAO-Beispiel Büroarbeit (Tabelle 5.1).</li>
					<li><b>Training:</b> MET-Werte des 2024 Adult Compendium je Aktivität und Intensität (Watt, km/h, Steigung). Angezeigt werden <b>aktive</b> kcal: Brutto minus dein Grundumsatz in derselben Zeit. Ohne Intensitätsangabe wird ein Bereich gezeigt.</li>
					<li><b>Körperfett</b> wird gespeichert, fließt aber noch nicht ein: Die dafür nötige Formel (fettfreie Masse) ist noch nicht am Original geprüft.</li>
					<li>Alle Werte sind Schätzungen. Auch Sportuhren liegen in Vergleichsstudien oft deutlich daneben, meist zu hoch.</li>
				</ul>
			</details>
		</div>
	</section>


	<section>
		<h2 class="sec"><HeartPulse aria-hidden="true" />Puls</h2>
		<p class="mute intro">Für Zone 2 in der Einheit. Der Bereich ist eine Orientierung, entscheidend ist der Sprechtest.</p>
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
			<details>
				<summary>Wie wird Zone 2 berechnet?</summary>
				<ul class="method">
					<li><b>HFmax</b> geschätzt nach Tanaka (2001): 208 − 0,7 × Alter. Einzelne Menschen weichen um etwa ±11 Schläge ab. Misst der Gurt in einer Einheit mehr (Mittel über 5 s, damit Ausreißer nicht zählen), gilt der gemessene Wert. Eine eigene Angabe, etwa aus einem Belastungstest, hat Vorrang.</li>
					<li><b>Zone 2</b> = moderater Bereich nach ACSM: mit Ruhepuls 40–59 % der Herzfrequenzreserve (Karvonen), sonst 64–76 % der HFmax. Diese Prozentwerte stammen aus Sekundärquellen und sind nicht am Original geprüft.</li>
					<li><b>Ruhepuls</b> morgens nach dem Aufwachen messen – oder mit dem Gurt: 2 Minuten ruhig sitzen, die App nimmt das niedrigste 30-Sekunden-Mittel.</li>
					<li><b>Sprechtest:</b> In Zone 2 kannst du in ganzen Sätzen reden, aber nicht singen. Passt das nicht zum Bereich, gilt dein Gefühl.</li>
				</ul>
			</details>
			{#if hrOk}
				<div class="belt">
					<h3>Pulsgurt</h3>
					{#if measuring}
						<p role="status"><b>Ruhig sitzen …</b> noch {measuring.left} s · {measuring.bpm ?? '–'} /min</p>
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
						<button class="primary wide" onclick={findBelt} disabled={scanning}>{scanning ? 'Suche läuft …' : 'Pulsgurt koppeln'}</button>
						{#if found?.length}
							<ul class="found">
								{#each found as d (d.id)}<li><button onclick={() => choose(d)}>{d.name}</button></li>{/each}
							</ul>
						{/if}
					{/if}
					{#if hrMsg}<p class="msg" role="status">{hrMsg}</p>{/if}
				</div>
			{/if}
		</div>
	</section>

	{#if healthOk}
		<section>
			<h2 class="sec"><Heart aria-hidden="true" />Apple Health</h2>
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
				{#if healthMsg}<p class="msg" role="status">{healthMsg}</p>{/if}
			</div>
		</section>
	{/if}

	<section>
		<h2 class="sec"><Bell aria-hidden="true" />Benachrichtigungen auf diesem Gerät</h2>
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
			{#if msg}<p class="msg" role="status">{msg}</p>{/if}
		</div>
	</section>

	<section>
		<h2 class="sec"><BellRing aria-hidden="true" />Was soll sich melden?</h2>
		<div class="card list">
			{#each TOGGLES as [key, label, hint] (key)}
				<label class="toggle">
					<span><b>{label}</b><small>{hint}</small></span>
					<input type="checkbox" role="switch" bind:checked={n[key]} onchange={changed} />
				</label>
			{/each}
		</div>
	</section>

	<section>
		<h2 class="sec"><CalendarDays aria-hidden="true" />Trainingsplan</h2>
		<p class="mute intro">An diesen Tagen erinnert dich die App zur angegebenen Uhrzeit, falls noch keine Einheit erfasst ist.</p>
		<div class="card list">
			{#each n.plan as d, i (i)}
				<div class="plan-row">
					<select aria-label="Wochentag {i + 1}" bind:value={d.day} onchange={resort}>
						{#each [1, 2, 3, 4, 5, 6, 0] as w (w)}<option value={w}>{WEEKDAYS[w]}</option>{/each}
					</select>
					<input type="time" aria-label="Uhrzeit {i + 1}" bind:value={d.time} onchange={resort} required />
					<button class="rm" aria-label="{WEEKDAYS[d.day]} entfernen" onclick={() => removeDay(i)}><X /></button>
					<div class="kind" role="radiogroup" aria-label="Art {i + 1}">
						{#each Object.entries(KINDS) as [k, l] (k)}
							<button role="radio" aria-checked={d.kind === k} aria-pressed={d.kind === k} onclick={() => { d.kind = k; changed(); }}>{l}</button>
						{/each}
					</div>
				</div>
			{:else}
				<p class="mute empty">Keine Trainingstage geplant – keine Erinnerungen.</p>
			{/each}
			<button class="add" onclick={addDay} disabled={n.plan.length >= 7}><Plus aria-hidden="true" />Trainingstag hinzufügen</button>
		</div>
		<p class="save" class:err={saveState === 'fehler'} aria-live="polite">
			<OkText text={saveState === 'speichert' ? 'Speichert …' : saveState === 'gespeichert' ? 'Gespeichert' : saveState === 'fehler' ? 'Nicht gespeichert – kein Netz? Änderung später wiederholen.' : ''} ok={saveState === 'gespeichert'} />
		</p>
	</section>
	<button class="logout" onclick={() => logout()} disabled={loggingOut}><LogOut aria-hidden="true" />Abmelden</button>
</main>

<BottomSheet open={!!logoutAsk} onclose={() => (logoutAsk = null)} title="Trotzdem abmelden?">
	{#if logoutView}
		<p>Auf diesem Gerät ist noch etwas, das nicht am Server liegt:</p>
		<ul class="unsent">
			{#if logoutView.waiting}<li>{logoutView.waiting === 1 ? 'eine gespeicherte Einheit' : `${logoutView.waiting} gespeicherte Einheiten`}</li>{/if}
			{#if logoutView.running}<li>die laufende Einheit</li>{/if}
			{#if logoutView.unsent}<li>Änderungen an Profil, Gewicht, Notizen oder Trainingsphase</li>{/if}
		</ul>
		<p>Beim Abmelden wird das gelöscht und lässt sich nicht zurückholen. Gespeichertes lädt die App von selbst hoch, sobald Netz da ist – dann erst abmelden.</p>
		<button class="danger" onclick={() => logout(true)} disabled={loggingOut}>Abmelden und löschen</button>
		<button onclick={() => (logoutAsk = null)}>Abbrechen</button>
	{/if}
</BottomSheet>

<style>
	.seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; background: var(--soft); border-radius: 14px; }
	.seg button { border: 0; background: transparent; min-height: 56px; flex-direction: column; gap: 0; line-height: 1.25; padding: 6px; }
	.seg button small { font: 500 12px var(--font-sans); color: var(--mute); }
	.seg button[aria-pressed='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px rgb(0 0 0 / .15); }
	.planlink { width: 100%; justify-content: space-between; text-align: left; min-height: 64px; padding: 10px 14px; gap: 10px; }
	.planlink span:first-child { display: grid; }
	.planlink small { font-weight: 400; color: var(--mute); font-size: 13px; }
	.planlink span:last-child { font-size: 24px; color: var(--mute); }
	.logout { margin-top: 32px; background: transparent; color: var(--mute); width: 100%; }
	.unsent { margin: 0; padding-left: 20px; display: grid; gap: 4px; }
	.danger { background: var(--destructive); border: 0; color: var(--primary-foreground); }
	header { display: flex; align-items: center; gap: 12px; }
	.back { width: 44px; height: 44px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--soft); color: var(--ink); text-decoration: none; font-size: 26px; line-height: 1; padding-bottom: 3px; }
	section { margin-top: 24px; }
	.sec { font: 600 13px var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 0 0 8px; display: flex; align-items: center; gap: 6px; }
	.sec :global(svg) { width: 15px; height: 15px; color: var(--acc); }
	.planlink :global(.chev), .rm :global(svg) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.add, .logout { gap: 6px; }
	.add :global(svg), .logout :global(svg) { width: 18px; height: 18px; }
	.device { display: grid; gap: 10px; }
	.device p, .device ol { margin: 0; }
	.device ol { padding-left: 22px; display: grid; gap: 4px; }
	.on { display: flex; align-items: center; gap: 8px; font-weight: 600; }
	.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success); }
	.row-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.wide { width: 100%; min-height: 52px; font-size: 17px; }
	.msg { font-size: 14px; color: var(--mute); }
	.list { padding: 4px 14px; }
	.toggle { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 0; min-height: 56px; cursor: pointer; }
	.toggle + .toggle { border-top: 1px solid var(--line); }
	.toggle b { display: block; font-size: 16px; }
	.toggle small { display: block; font-size: 13px; color: var(--mute); line-height: 1.4; }
	.toggle input {
		appearance: none; -webkit-appearance: none; flex: none; width: 52px; height: 32px; min-height: 32px; padding: 0; border-radius: 16px;
		background: var(--line); border: 0; position: relative; cursor: pointer; transition: background .2s;
	}
	.toggle input::after { content: ''; position: absolute; top: 3px; left: 3px; width: 26px; height: 26px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgb(0 0 0 / .3); transition: transform .2s; }
	.toggle input:checked { background: var(--acc); }
	.toggle input:checked::after { transform: translateX(20px); }
	.intro { margin: 0 0 8px; }
	.plan-row { display: grid; grid-template-columns: minmax(0, 1fr) 128px 44px; gap: 8px; padding: 12px 0; align-items: center; }
	.kind { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 3px; background: var(--soft); border-radius: 12px; }
	.kind button { border: 0; background: transparent; min-height: 44px; font-size: 15px; }
	.kind button[aria-pressed='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px rgb(0 0 0 / .15); }
	.plan-row + .plan-row { border-top: 1px solid var(--line); }
	.plan-row select, .plan-row input { width: 100%; padding: 0 6px; }
	.rm { width: 44px; padding: 0; background: transparent; color: var(--mute); }
	.empty { margin: 12px 0; }
	.add { width: 100%; margin: 8px 0 10px; background: transparent; border-style: dashed; }
	.profile { display: grid; gap: 12px; }
	.profile .field { display: grid; gap: 6px; font-size: 15px; }
	.seg2 { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 3px; background: var(--soft); border-radius: 12px; }
	.seg2 button { border: 0; background: transparent; min-height: 44px; font-size: 15px; }
	.seg2 button[aria-pressed='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px rgb(0 0 0 / .15); }
	.pgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
	.pgrid.two { grid-template-columns: 1fr 1fr; }
	.belt { display: grid; gap: 10px; border-top: 1px solid var(--line); padding-top: 12px; }
	.belt h3 { margin: 0; font-size: 16px; }
	.belt p { margin: 0; }
	.found { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.found button { width: 100%; min-height: 48px; text-align: left; }
	.pgrid label { display: grid; gap: 4px; font-size: 13px; color: var(--mute); align-content: start; }
	.pgrid input { width: 100%; text-align: center; font-weight: 600; color: var(--ink); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.perr { color: var(--destructive); font-size: 12px; }
	.profile .save { margin: 0; min-height: 0; }
	.need { display: grid; gap: 10px; background: var(--soft); border-radius: 12px; padding: 10px 12px; }
	.need div { display: grid; }
	.need .k { font-size: 13px; color: var(--mute); }
	.need b { font-size: 18px; }
	.need small { font-size: 13px; color: var(--mute); }
	details summary { min-height: 44px; display: flex; align-items: center; font-weight: 600; cursor: pointer; }
	.method { margin: 0; padding-left: 20px; display: grid; gap: 6px; font-size: 14px; }
	.save { min-height: 22px; margin: 8px 2px 0; font-size: 14px; color: var(--mute); }
	.save.err { color: var(--destructive); }
	@media (prefers-reduced-motion: reduce) { .toggle input, .toggle input::after { transition: none; } }
</style>
