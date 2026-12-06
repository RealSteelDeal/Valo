<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loginError } from '$lib/safeSend';
	import { fetchCatalog, cachedCatalog, loadLastValues, resolveTemplate, routines } from '$lib/data';
	import { planSeconds } from '$lib/budget';
	// Geschätzte Dauer aus den aufgelösten Blöcken (realistische Schätzung, nicht die gespeicherten Block-Minuten)
	const estMin = (r) => Math.round(planSeconds(r.blocks) / 60);
	import { adoptStandardPlan } from '$lib/onboard';
	import { readOutbox, onOutbox, flush, readUploaded, recentUploads } from '$lib/outbox';
	import { flushActivities, readActivityQueue, onActivityQueue, readUploadedActivities, recentActivityUploads } from '$lib/activityOutbox';
	import { signIn } from '$lib/accountApi';
	import { loadConsent, readConsent, consentGate } from '$lib/consent';
	import { loginGate } from '$lib/loginGate.svelte.js';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Message from '$lib/Message.svelte';
	import { live, startSession } from '$lib/live.svelte.js';
	import { scheduleUploadCheck } from '$lib/push';
	import { readProfile } from '$lib/profile';
	import { parsePbDate, isLegacyAccount } from '$lib/legacy';
	import { onboarding, needsOnboarding, showSetupCard, withOnboarding } from '$lib/onboarding';
	import { cachedPhaseLog, phaseAt, dayKey } from '$lib/phase';
	import { loadStatsData, cachedStatsData, buildEntries, buildActivities, weekSummary, streakFor } from '$lib/stats';
	import { readNotify } from '$lib/notify';
	import { goalLog, goalOf } from '$lib/goal';
	import { weekDays, todayPlan, doneParts, entryHref, outsideText, weekLine, plannedLine } from '$lib/today';
	import { progress, pausedOf, pauseState, shortDay } from '$lib/progressField';
	import { Button } from '$lib/components/ui/button';
	import KindIcon from '$lib/KindIcon.svelte';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import Flame from '@lucide/svelte/icons/flame';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import Play from '@lucide/svelte/icons/play';
	import Clock from '@lucide/svelte/icons/clock';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import WifiOff from '@lucide/svelte/icons/wifi-off';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import Check from '@lucide/svelte/icons/check';
	import Scale from '@lucide/svelte/icons/scale';
	import WandSparkles from '@lucide/svelte/icons/wand-sparkles';
	import X from '@lucide/svelte/icons/x';
	import Lock from '@lucide/svelte/icons/lock';
	import { bodyLog, logWeight, measureValue, series, movingAverage, profileFromLog } from '$lib/body';
	import OkText from '$lib/OkText.svelte';
	import BudgetSheet from '$lib/BudgetSheet.svelte';
	import Timer from '@lucide/svelte/icons/timer';
	import History from '@lucide/svelte/icons/rotate-ccw-clock';
	import PageHeader from '$lib/PageHeader.svelte';
	import Wordmark from '$lib/Wordmark.svelte';
	import { holder } from '$lib/gesture';
	import { unlockAudio } from '$lib/sound';
	import TipCard from '$lib/TipCard.svelte';
	import { pickTips, tipContext } from '$lib/tips';
	import { coach } from '$lib/coach';

	let user = $state(pb.authStore.isValid ? pb.authStore.record : null);
	let email = $state('');
	let password = $state('');
	let error = $state('');
	// Nach „Konto löschen“ (hier bzw. auf einem anderen Gerät) startet die Seite mit ?konto=geloescht bzw. =entfernt (F4)
	let gone = $state('');
	let catalog = $state(cachedCatalog());
	let outbox = $state(readOutbox());
	let uploaded = $state(readUploaded());
	let online = $state(true);
	let gLog = $state(goalLog.get());
	let body = $state(bodyLog.get());
	// Körperdaten verschlüsselt und gesperrt (F-E4): kein Schnelleintrag, der den unbekannten Verlauf überschriebe.
	let bodyLocked = $state(bodyLog.locked());
	let quickKg = $state('');
	let quickErr = $state('');
	const kgSeries = $derived(series(body, 'kg'));
	let today = $state(new Date()); // neu beim Zurückkehren in die App (über Mitternacht offen)
	const todayKey = $derived(dayKey(today));
	const todayKg = $derived(kgSeries.at(-1)?.date === todayKey ? kgSeries.at(-1).value : null);
	const kgAvg = $derived(kgSeries.length > 1 ? movingAverage(kgSeries).at(-1).value : null);
	const kgText = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
	function quickSave() {
		const kg = measureValue('kg', quickKg);
		if (kg == null) { quickErr = 'Bitte ein Gewicht zwischen 30 und 250 kg.'; return; }
		body = logWeight(kg);
		quickKg = '';
		quickErr = '';
		today = new Date();
		profileFromLog(body, ['kg']); // Kalorien rechnen mit dem neuesten Gewicht, auch offline
	}
	let statsData = $state(cachedStatsData()); // letzter Stand sofort, damit die Woche nicht erst bei 0 steht
	// Gerade hochgeladene zählen, bis der Auswertungsstand sie enthält (sonst springt „erledigt“ kurz zurück).
	const entries = $derived(statsData ? buildEntries(statsData, [...outbox, ...recentUploads(uploaded, statsData.at)], catalog) : []);
	// Aktivitäten außerhalb (P4-2): Server + Warteschlange + eben hochgeladene (bis der Auswertungsstand sie kennt).
	let actQueue = $state(readActivityQueue());
	let actUploaded = $state(readUploadedActivities());
	const activities = $derived(buildActivities(statsData, actQueue, recentActivityUploads(actUploaded, statsData?.at)));
	const week = $derived(weekSummary(entries, { goal: goalOf(gLog, catalog.templates), now: today, weeks: 1, activities }).at(-1));
	// Serie mit Pausen (Erfolge EF-1): pausierte Wochen ohne erfülltes Kraft-Soll unterbrechen nicht
	let prog = $state(progress.get());
	// dieselbe Rechnung wie Auswertung und Meilensteine „Serie“: Fenster bis zur ersten Einheit (`streakFor`)
	const streak = $derived(streakFor(entries, { goal: goalOf(gLog, catalog.templates), now: today, paused: pausedOf(prog) }));
	// Laufende Pause: Badge „8 Wochen · pausiert bis 13.12.“ (nur Anzeige; pausieren über Auswertung → Woche, P3 A21)
	const pausedTo = $derived.by(() => { const st = pauseState(prog, today); return st.mode === 'paused' ? st.current.to : null; });
	const plan = $derived(readNotify(user?.notify).plan);
	const shown = $derived(routines(catalog.templates));
	// Phase nur noch für Vorlagen im Format 1 (Konto ohne eigene Routinen).
	const phaseKey = $derived(user ? phaseAt(cachedPhaseLog(), today) : 'a');
	// Kalender und Heute-Karte aus denselben Einträgen (today.js), damit „erledigt“ überall gleich ist.
	// Tage vor der Kontoerstellung neutral (Einfach 3.1); ohne `created` (älterer Datensatz) wie bisher.
	const since = $derived(Number.isFinite(parsePbDate(user?.created)) ? new Date(parsePbDate(user?.created)) : null);
	const days = $derived(weekDays({ entries, plan, list: shown, now: today, activities, since }));
	// Bis zur ersten Einheit statt der Satzzeile: was diese Woche geplant ist (keine Nullen, Einfach 3.1).
	const fresh = $derived(!entries.length && !activities.length);
	const wline = $derived(weekLine(week));
	const pline = $derived(plannedLine(days));
	// „Zuletzt“: die jüngste Einheit aus Server + Outbox (auch offline und wartend), eine Zeile (V12 b).
	const last = $derived(entries.at(-1) || null);
	const todayState = $derived(todayPlan({ entries, plan, list: shown, now: today }));
	const todayEntry = $derived(todayState.next?.entry || null);
	// Neues Konto ohne eigene Routine („Später“, offline ohne Entscheidung): Karte „Plan einrichten“ an der Stelle der
	// Heute-Karte (Einfach E7, Konzept 3.1/4.4); die globalen Standardvorlagen bleiben unter „Weitere Routinen“ startbar.
	let onbV = $state(onboarding.get());
	const setup = $derived(!!user && showSetupCard({ record: user, templates: catalog.templates, state: onbV }));
	const todayRoutine = $derived(setup ? null : todayState.next?.routine || null);
	// Alles Geplante erledigt: „Nochmal starten“ wiederholt die Routine der zuletzt erledigten Einheit. Ohne sie
	// (ohne Routine nachgetragen, archiviert) kein „Nochmal“: Die Plan-Routine steht dann unter „Weitere Routinen“.
	const againRoutine = $derived(todayState.next ? null : todayState.done.map((s) => shown.find((t) => t.id === s.done.template)).filter(Boolean).at(-1) || null);
	const runningToday = $derived(!!live.s && !!todayRoutine && (live.s.plan?.tplId ? live.s.plan.tplId === todayRoutine.id : live.s.tplKey === todayRoutine.key));
	const hasToday = $derived(!!todayRoutine || todayState.done.length > 0);
	const others = $derived(shown.filter((t) => t.id !== (todayRoutine || againRoutine)?.id));
	let adopted = $state(false);
	const greeting = $derived.by(() => { const h = today.getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'; });
	const dateLabel = $derived(today.toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' }));

	pb.authStore.onChange(() => {
		user = pb.authStore.isValid ? pb.authStore.record : null;
		statsData = cachedStatsData();
		uploaded = readUploaded();
		actQueue = readActivityQueue();
		actUploaded = readUploadedActivities();
		body = bodyLog.get(); // nach dem Anmelden: Verlauf aus dem Konto statt leer
		bodyLocked = bodyLog.locked();
		gLog = goalLog.get();
		prog = progress.get();
		onbV = onboarding.get();
	});

	/**
	 * Neues Konto ohne Routinen, Einheiten und Onboarding-Stand → /willkommen (Konzept 4.6). Nur mit frischem Katalog und
	 * Einheiten-Zählung vom Server, nie während einer laufenden Einheit; offline bleibt die Startseite (keine Entscheidung).
	 */
	async function toOnboarding(fresh) {
		const record = pb.authStore.record;
		if (!record || isLegacyAccount(record) || live.s || fresh.templates.some((t) => t.user === record.id)) return false;
		let sessions;
		try {
			await Promise.all([onboarding.sync(), coach.sync()]);
			sessions = (await pb.collection('sessions').getList(1, 1, { fields: 'id' })).totalItems;
		} catch {
			return false;
		}
		onbV = onboarding.get();
		if (!needsOnboarding({ record, fresh, sessions, outbox: readOutbox().length, live: !!live.s, state: onbV, coach: coach.get() })) return false;
		goto('/willkommen', { replaceState: true });
		return true;
	}
	function hideSetup() {
		onboarding.set(withOnboarding(onboarding.get(), { hide: true }));
	}

	async function load() {
		if (!pb.authStore.isValid) return;
		let fresh = null;
		try {
			fresh = await fetchCatalog();
		} catch {
			// offline: letzter Stand
		}
		catalog = fresh || cachedCatalog();
		if (fresh && (await toOnboarding(fresh))) return;
		adoptStandardPlan().then((res) => {
			if (res.catalog) catalog = res.catalog;
			if (res.created) adopted = true;
		});
		loadLastValues();
		flush();
		flushActivities();
		goalLog.sync();
		bodyLog.sync();
		progress.sync();
		statsData = await loadStatsData();
		actUploaded = readUploadedActivities();
	}

	// Anmelden über eine Hilfsinstanz (accountApi.js, D24): Warten auf dem Gerät noch Daten eines anderen Kontos, fragt die
	// Seite erst nach, bevor die Anmeldung gilt; „Abbrechen“ verwirft sie, nur „Trotzdem verwerfen“ übernimmt sie.
	let switchAsk = $state(null);
	const keepSwitch = holder();
	const switchView = $derived(keepSwitch(switchAsk));
	let signing = $state(false);
	// Stand der Einwilligung gleich nach dem Anmelden (höchstens 4 s, G): fehlt A bzw. gibt es eine neue Fassung, geht es
	// direkt zu /einwilligung, ohne dass Start erst aufblitzt (Review F6). Ohne Netz bzw. ohne Antwort: letzter Spiegel.
	async function consentTarget() {
		const record = pb.authStore.record;
		let st = null;
		if (navigator.onLine) st = await Promise.race([loadConsent().catch(() => null), new Promise((r) => setTimeout(() => r(null), 4000))]);
		st ||= readConsent();
		const asked = Math.max(onboarding.get()?.privacy || 0, record?.onboarding?.privacy || 0);
		return consentGate({ record, st, asked }) ? `/einwilligung?ziel=${encodeURIComponent('/')}` : '';
	}
	async function finishLogin(commit) {
		password = '';
		signing = true;
		loginGate.pending = true;
		// Anderes Konto als zuletzt auf diesem Gerät: dessen lokale Daten sind weg, also frisch starten.
		if (await commit()) { location.replace('/'); return; }
		const to = await consentTarget();
		if (to) await goto(to, { replaceState: true });
		loginGate.pending = false;
		signing = false;
		if (to) return;
		pickStartTip();
		await load();
	}
	async function login(e) {
		e.preventDefault();
		error = '';
		gone = '';
		signing = true;
		let res;
		try {
			res = await signIn(email, password);
		} catch (e) {
			error = loginError(e, navigator.onLine);
			signing = false;
			return;
		}
		signing = false;
		if (res.decision === 'ask') { switchAsk = res; return; }
		await finishLogin(res.commit);
	}
	async function discardAndLogin() {
		const res = switchAsk;
		switchAsk = null;
		await finishLogin(res.commit);
	}

	// „Wenig Zeit?“: Sheet mit Vorschau; der Inhalt bleibt beim Ausblenden stehen.
	let budgetFor = $state(null);
	const keepBudget = holder();
	const budgetView = $derived(keepBudget(budgetFor));

	/** budget (Minuten): Plan-Kopie kürzen; ohne Budget wie bisher. */
	function start(t, budget = null) {
		unlockAudio(); // iOS gibt Web Audio erst nach einer Berührung frei
		budgetFor = null;
		startSession(t, catalog, phaseKey, budget ? { budget } : {});
		scheduleUploadCheck(live.s.startedAt);
		goto('/einheit');
	}

	// Tipp einmal beim Öffnen wählen und bis zum Verlassen halten (markShown macht die Karte selbst).
	let startTip = $state(null);
	function pickStartTip() {
		if (!pb.authStore.isValid) return;
		const now = new Date();
		const running = !!live.s && dayKey(new Date(live.s.startedAt)) === dayKey(now);
		const ctx = tipContext({ entries, catalog, coach: coach.get(), profile: readProfile(), plan, list: shown, now, goalLog: gLog, phaseKey, running, goal: goalOf(gLog, catalog.templates) });
		startTip = pickTips(ctx, 'start')[0] || null;
	}

	const fmtDate = (iso) => new Date(iso).toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' });
	// Ablauf der Heute-Karte als Textzeile statt Chips (V12 b)
	const flowText = (r) => r.blocks.map((b) => b.name).join(' · ');

	onMount(() => {
		const k = new URLSearchParams(location.search).get('konto');
		if (k && !pb.authStore.isValid) gone = k === 'geloescht' ? 'Dein Konto ist gelöscht. Die Daten auf diesem Gerät wurden entfernt.' : k === 'entfernt' ? 'Dieses Konto wurde gelöscht. Die Daten auf diesem Gerät wurden entfernt.' : '';
		if (k) history.replaceState(history.state, '', location.pathname);
		online = navigator.onLine;
		const on = () => { online = true; load(); };
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		const un = onOutbox((items) => { outbox = items; uploaded = readUploaded(); if (!items.length) load(); });
		const unAct = onActivityQueue((items, rec) => {
			actQueue = items;
			if (rec) actUploaded = readUploadedActivities();
		});
		const unGoal = goalLog.on((v) => (gLog = v));
		const unBody = bodyLog.on((v, st) => { body = v; bodyLocked = !!st?.locked; });
		const unProg = progress.on((v) => (prog = v));
		const unOnb = onboarding.on((v) => (onbV = v));
		const wake = () => { if (document.visibilityState === 'visible') today = new Date(); };
		document.addEventListener('visibilitychange', wake);
		pickStartTip();
		load();
		return () => { removeEventListener('online', on); removeEventListener('offline', off); un(); unAct(); unGoal(); unBody(); unProg(); unOnb(); document.removeEventListener('visibilitychange', wake); };
	});
</script>

<main>
	{#if !user || loginGate.pending}
		<div class="login-wrap">
			<h1 class="brand"><Wordmark /></h1>
			{#if gone}<Message kind="ok" box title="Konto gelöscht" text={gone} class="gone" />{/if}
			<p class="mute">Melde dich an, um Einheiten zu erfassen.</p>
			<form class="card login" onsubmit={login} data-unsaved={email || password ? '' : undefined}>
				<label>E-Mail <input type="email" bind:value={email} autocomplete="username" required /></label>
				<label>Passwort <input type="password" bind:value={password} autocomplete="current-password" required /></label>
				<button class="primary" disabled={signing} aria-busy={signing}>Anmelden</button>
				{#if error}<p role="alert" class="err">{error}</p>{/if}
			</form>
			<nav class="legal" aria-label="Rechtliches"><a href="/datenschutz">Datenschutz</a><a href="/ueber">Über die App</a></nav>
		</div>
	{:else}
		<!-- Sync-Status nur offline bzw. solange Einheiten warten (Einfach 3.1, N16): kein Status ohne Handlungsbedarf -->
		{#snippet syncState()}
			<div class="sync" role="status">
				<Badge variant={outbox.length ? 'secondary' : 'outline'} class="h-7 gap-1.5 px-2.5 text-[13px]">
					{#if outbox.length}<CloudUpload />{:else}<WifiOff />{/if}
					{online ? 'Online' : 'Offline'}
				</Badge>
				<span class="mute">
					{#if !online}Einheiten werden später hochgeladen{/if}
					{#if outbox.length}{!online ? ' · ' : ''}{outbox.length} {outbox.length === 1 ? 'Einheit wartet' : 'Einheiten warten'} auf Upload{/if}
					{#if outbox[0]?.error} · Fehler: {outbox[0].error}{/if}
				</span>
			</div>
		{/snippet}
		<PageHeader title={greeting} eyebrow={dateLabel} bar="Start" class="top" extra={!online || outbox.length ? syncState : undefined} />

		{#if live.s}
			<Button href="/einheit" size="lg" class="resume primary mt-5 h-12 w-full justify-between">
				<span class="flex min-w-0 items-center gap-2"><Play class="size-5" />{live.s.ended ? 'Einheit abschließen' : 'Einheit fortsetzen'}</span>
				<ChevronRight class="size-6" />
			</Button>
		{/if}

		{#if setup}
			<!-- „Plan einrichten“ (E7) an der Stelle der Heute-Karte; schließbar, bleibt auf /plan und im Trainingsprofil -->
			<Card.Root class="tpl setup gap-3 pb-(--card-pad)" data-setup>
				<Card.Content class="grid gap-3 px-(--card-pad)">
					<div class="tpl-head setup-head">
						<span class="setup-ico" aria-hidden="true"><WandSparkles /></span>
						<div class="grid gap-1">
							<p class="tl-eyebrow">Dein Plan</p>
							<h3>Noch kein eigener Plan</h3>
						</div>
						<button type="button" class="setup-x" aria-label="Karte „Plan einrichten“ ausblenden" onclick={hideSetup}><X aria-hidden="true" /></button>
					</div>
					<p class="flow">Ein paar Fragen zu Zielen und Zeit, dann ein Plan, der zu dir passt. Jede Frage lässt sich überspringen.</p>
					<Button href="/willkommen" size="lg" variant={live.s ? 'outline' : 'default'} class="{live.s ? '' : 'primary'} h-12">Plan einrichten</Button>
				</Card.Content>
			</Card.Root>
		{/if}

		<!-- Heute zuerst (Verschlanken V12 b, N16): Erledigt bzw. Heute-Karte direkt unter dem Gruß -->
		<!-- Nur mit Inhalt: Svelte lässt in einem leeren Zweig Anker und Leerraum stehen, `:empty` griffe dann nie -->
		{#if hasToday}
		<section class="heute" data-today={todayRoutine ? 'planned' : 'done'}>
			{#if todayState.done.length}
				<Card.Root class="today-done gap-0 py-0" data-state="done">
					<ul class="done-list">
						{#each todayState.done as slot (slot.done.id)}
							{@const e = slot.done}
							<li>
								<a href={entryHref(e)}>
									<KindIcon kind={e.kind} size="sm" />
									<span class="dtx">
										<span class="tl-eyebrow"><OkText text="Erledigt" ok /></span>
										<b>{e.name}</b>
										<small>{#each doneParts(e) as part, i (i)}{#if i}{' · '}{/if}<span class="nw">{part}</span>{/each}</small>
										{#if e.pending}<Badge variant="secondary" class="pend mt-1 h-6 w-fit gap-1"><CloudUpload />noch nicht hochgeladen</Badge>{/if}
									</span>
									<ChevronRight class="chev" aria-hidden="true" />
								</a>
							</li>
						{/each}
					</ul>
					{#if againRoutine && !live.s}
						<div class="again">
							<Button variant="outline" class="h-11 flex-1 text-[15px]" aria-label="{againRoutine.name} nochmal starten" onclick={() => start(againRoutine)}><Play />Nochmal starten</Button>
							<Button variant="outline" size="icon" aria-label="Wenig Zeit für {againRoutine.name}?" onclick={() => (budgetFor = againRoutine)}><Timer class="size-5" aria-hidden="true" /></Button>
						</div>
					{/if}
				</Card.Root>
			{/if}
			{#if todayRoutine}
				{@const r = resolveTemplate(todayRoutine, phaseKey, catalog.exercises)}
				<Card.Root class="tpl today-card planned tl-hero gap-3 pb-(--card-pad)" data-state="planned">
					<Card.Content class="grid gap-3 px-(--card-pad)">
						<div class="tpl-head">
							<KindIcon kind={todayRoutine.kind} />
							<div class="grid gap-1">
								<p class="tl-eyebrow">Heute · {todayEntry.time}</p>
								<h3>{todayRoutine.name}</h3>
								<span class="meta"><Clock class="size-3.5" />ca. {estMin(r)} min</span>
							</div>
						</div>
						<p class="flow">{flowText(r)}</p>
						{#if live.s}
							<!-- Läuft eine Einheit, ist „fortsetzen“ oben die einzige Hauptaktion: hier nur eine Textzeile (Einfach 3.1) -->
							<p class="livenote" role="note">{runningToday ? 'Läuft gerade – oben fortsetzen.' : 'Andere Einheit läuft – erst abschließen, dann starten.'}</p>
						{:else}
							<div class="startrow">
								<Button size="lg" class="primary h-12 flex-1" aria-label="{todayRoutine.name} starten" onclick={() => start(todayRoutine)}><Play class="size-5" />Starten</Button>
								<Button variant="outline" class="short size-12 p-0" aria-label="Wenig Zeit?" title="Wenig Zeit?" onclick={() => (budgetFor = todayRoutine)}><Timer class="size-5" aria-hidden="true" /></Button>
							</div>
						{/if}
					</Card.Content>
				</Card.Root>
			{/if}
		</section>
		{/if}

		<!-- Woche: Kalender und eine Satzzeile statt Kacheln; die ganze Karte führt zur Auswertung (V12 b, N16) -->
		<Card.Root class="week gap-3 py-(--card-pad)" aria-labelledby="week-title" data-week={week?.key}>
			<Card.Header class="whead px-(--card-pad)">
				<Card.Title><h2 id="week-title" class="tl-card-title"><a class="wlink" href="/auswertung">Diese Woche<span class="sr-only">{' – Details'}</span></a></h2></Card.Title>
				<Card.Action class="wact">
					{#if pausedTo}
						<!-- pausiert: Text statt nur Farbe, Symbol circle-pause; die Zahl nur mit Serie (keine nackte 0) -->
						<Badge class="streak paused h-auto min-h-7 shrink flex-wrap justify-start gap-x-1 gap-y-0 whitespace-normal bg-primary-soft text-primary-ink" data-paused={pausedTo} title="Serie pausiert bis {shortDay(pausedTo)}{streak ? ` · ${streak} ${streak === 1 ? 'Woche' : 'Wochen'} in Folge mit erfülltem Kraft-Soll` : ''}"><CirclePause />{#if streak}<span class="snum">{streak} {streak === 1 ? 'Woche' : 'Wochen'}{' · '}</span>{/if}<span class="sto">pausiert bis {shortDay(pausedTo)}</span></Badge>
					{:else if streak}<Badge class="streak h-7 gap-1 bg-primary-soft text-primary-ink" title="{streak} {streak === 1 ? 'Woche' : 'Wochen'} in Folge mit erfülltem Kraft-Soll"><Flame />{streak} {streak === 1 ? 'Woche' : 'Wochen'}</Badge>{/if}
					<ChevronRight class="wchev" aria-hidden="true" />
				</Card.Action>
			</Card.Header>
			<Card.Content class="grid gap-3 px-(--card-pad)">
				<ol class="days" aria-label="Trainingstage dieser Woche">
					{#each days as d (d.label)}
						<li class:today={d.today} data-day={d.key} data-kind={d.kind} data-planned={d.planned} data-before={d.before ? '' : undefined} title={d.plan || undefined} aria-label="{d.label} {d.date}.{d.kind ? `: ${d.kind === 'kraft' ? 'Krafttag' : 'Ausdauer'} erledigt` : d.plan ? ` – geplant ${d.plan.slice(d.label.length + 2)}` : ''}{d.outside ? `, ${outsideText(d.outside)}` : ''}">
							<span class="dl">{d.label}</span>
							<span class="dm" aria-hidden="true">{#if d.kind}<Check class="size-4" strokeWidth={3} />{:else}{d.date}{/if}{#if d.outside}<span class="tl-art-dot" data-outside={d.outside}></span>{/if}</span>
						</li>
					{/each}
				</ol>
				{#if fresh && pline}
					<p class="wline" data-testid="week-line">{pline}</p>
				{:else if wline.length}
					<p class="wline" data-testid="week-line">{#each wline as part, i (i)}{#if i}{' · '}{/if}<span class="nw">{part}</span>{/each}</p>
				{/if}
			</Card.Content>
		</Card.Root>

		<!-- Gewicht als eine Zeile ohne Abschnittstitel (V12 b, V8 b): Feld mit Einheit und „Eintragen“ als Rahmen -->
		{#if todayKg != null}
			<a class="rowbox bodyrow" href="/koerper">
				<Scale class="ico" aria-hidden="true" />
				<span class="txt">Heute <b>{kgText(todayKg)} kg</b>{#if kgAvg != null}<span class="mute">{' · '}Ø 7 Tage {kgText(kgAvg)} kg</span>{/if}</span>
				<Check class="okc" aria-label="eingetragen" />
				<ChevronRight class="chev" aria-hidden="true" />
			</a>
		{:else if !bodyLocked}
			<form class="rowbox quick" data-unsaved={quickKg.trim() ? '' : undefined} onsubmit={(e) => { e.preventDefault(); quickSave(); }}>
				<Scale class="ico" aria-hidden="true" />
				<label class="qlabel" for="quick-kg">Gewicht heute</label>
				<span class="kgfield"><input id="quick-kg" inputmode="decimal" bind:value={quickKg} placeholder="z. B. {kgSeries.length ? kgText(kgSeries.at(-1).value) : '75,5'}" aria-label="Gewicht heute in kg" /><span class="unit" aria-hidden="true">kg</span></span>
				<button class="secondary">Eintragen</button>
			</form>
			{#if quickErr}<p class="mute qerr" role="alert"><OkText text={quickErr} ok={false} /></p>{/if}
		{:else}
			<!-- Gesperrt (F-E4, 7.8): kein Formular, aber der Weg zum Entsperren statt einer leeren Stelle; keine Primärfläche -->
			<a class="rowbox bodyrow lockedrow" href="/einstellungen/sicherheit" data-testid="body-locked">
				<Lock class="ico" aria-hidden="true" />
				<span class="txt">Gewicht<span class="mute">{' · '}auf diesem Gerät gesperrt</span></span>
				<span class="unlock">Entsperren</span>
				<ChevronRight class="chev" aria-hidden="true" />
			</a>
		{/if}

		<TipCard tip={startTip} class="start-tip" />

		<!-- Andere Routinen (V13 b): Text ist kein Knopf, rechts zwei Symbol-Ziele (Zeitbudget, Starten) -->
		<h2 class="tl-group-label rgroup">{hasToday ? 'Weitere Routinen' : 'Training starten'}</h2>
		{#if !catalog.templates.length}
			<p class="mute">Routinen werden geladen …</p>
		{/if}
		{#if others.length}
			<ul class="rowbox tpls">
				{#each others as t (t.id)}
					{@const r = resolveTemplate(t, phaseKey, catalog.exercises)}
					{@const running = !!live.s && (live.s.plan?.tplId ? live.s.plan.tplId === t.id : live.s.tplKey === t.key)}
					<li class="tpl" data-routine={t.id}>
						<KindIcon kind={t.kind} size="sm" />
						<span class="ttx"><b>{t.name}</b><small>{running ? 'Läuft gerade' : `ca. ${estMin(r)} min · ${r.blocks.length} ${r.blocks.length === 1 ? 'Block' : 'Blöcke'}`}</small></span>
						<button type="button" class="budget" disabled={!!live.s} aria-label="Wenig Zeit für {t.name}?" onclick={() => (budgetFor = t)}><Timer aria-hidden="true" /></button>
						<button type="button" class="go" disabled={!!live.s} aria-label="{t.name} starten" onclick={() => start(t)}><Play aria-hidden="true" /></button>
					</li>
				{/each}
			</ul>
		{/if}
		{#if adopted}<p class="mute adopted" role="status"><OkText text="Standardplan übernommen – anpassbar unter Routinen & Wochenplan" ok /></p>{/if}
		<a class="tl-textbtn adjust" href="/plan">Routinen & Wochenplan</a>

		<!-- „Zuletzt“ als eine Zeile mit Schulterwert und Link (V12 b, Einfach 3.1); ohne Einheit entfällt sie -->
		{#if last}
			<ul class="rowbox recent">
				<li>
					<a href={entryHref(last)} aria-label="Zuletzt: Einheit vom {fmtDate(last.started)} öffnen">
						<History class="ico" aria-hidden="true" />
						<span class="txt">
							<b>Zuletzt: {fmtDate(last.started)} · {last.kind === 'kraft' ? 'Kraft' : 'Ausdauer'}</b>
							<span class="sh">{#each [...doneParts(last), `Schulter ${last.shoulder}`] as part, i (i)}{#if i}{' · '}{/if}<span class="nw">{part}</span>{/each}</span>
						</span>
						<ChevronRight class="chev" aria-hidden="true" />
					</a>
				</li>
			</ul>
			<a class="tl-textbtn all" href="/einheiten/">Alle Einheiten</a>
		{/if}
	{/if}
	<BottomSheet open={!!switchAsk} onclose={() => (switchAsk = null)} title="Daten eines anderen Kontos">
		{#if switchView}
			<div class="switch">
			<p>Auf diesem Gerät warten noch Daten des Kontos, das hier zuletzt angemeldet war. Sie sind noch nicht am Server. Damit sie hochgeladen werden, erst mit dem bisherigen Konto anmelden.</p>
			<p class="mute">Mit „Trotzdem verwerfen“ werden sie gelöscht und lassen sich nicht zurückholen.</p>
			<button class="danger" onclick={discardAndLogin}>Trotzdem verwerfen</button>
			<button class="secondary" onclick={() => (switchAsk = null)}>Abbrechen</button>
			</div>
		{/if}
	</BottomSheet>
</main>

<BudgetSheet open={!!budgetFor} routine={budgetView} {catalog} {phaseKey} onstart={(min) => start(budgetView, min)} onclose={() => (budgetFor = null)} />

<style>
	.login-wrap { min-height: 70dvh; display: grid; align-content: center; gap: 8px; max-width: 420px; margin: 0 auto; }
	.login { display: grid; gap: 14px; margin-top: 12px; }
	.login input { width: 100%; }
	.login button { min-height: var(--btn-height); }
	.legal { display: flex; justify-content: center; gap: 16px; }
	.legal a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 4px; color: var(--mute); font-size: 15px; }
	.err { color: var(--destructive-ink); margin: 0; font-size: 14px; }
	label { display: grid; gap: 4px; font-size: 15px; }
	.brand { font-size: 44px; color: var(--heading); }
	.sync { margin-top: 4px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
	.sync .mute:empty { display: none; }
	/* eigener Klassenname: `.today` träfe in dieser Komponente auch den heutigen Kalendertag `li.today` */
	.heute { margin-top: 16px; display: grid; gap: 12px; }
	:global(.setup) { margin-top: 16px; }
	.setup-head { align-items: flex-start; }
	.setup-head > .grid { flex: 1; min-width: 0; }
	.setup-ico { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: var(--radius-control); background: var(--icon-soft); color: var(--icon); }
	.setup-ico :global(svg) { width: 22px; height: 22px; }
	.setup-x { flex: none; width: 44px; height: 44px; min-height: 44px; margin: -8px -8px 0 0; padding: 0; display: grid; place-items: center; border-color: transparent; background: transparent; color: var(--muted-foreground); }
	.setup-x :global(svg) { width: 20px; height: 20px; }
	:global(.week) { margin-top: var(--section-gap); position: relative; }
	/* Die ganze Karte ist der Link zur Auswertung (gestreckter Link über den Titel, V12 b) */
	/* Trefferfläche des Links selbst ≥ 44 px, ohne die Kopfzeile zu vergrößern */
	.wlink { display: inline-flex; align-items: center; min-height: 44px; margin: -12px 0; color: inherit; text-decoration: none; }
	.wlink::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
	.wlink:focus-visible { outline: none; }
	:global(.week:has(.wlink:focus-visible)) { outline: 3px solid var(--ring); outline-offset: 2px; }
	:global(.week:has(.wlink:active)) { background: var(--soft); }
	:global(.wact) { display: flex; align-items: center; gap: 4px; }
	/* pausiert: der Titel bricht nie um (Stufe 2 nie mitten im Ausdruck), nur das Badge wird bei Bedarf zweizeilig */
	:global(.streak.paused) .snum, :global(.streak.paused) .sto { white-space: nowrap; }
	:global(.whead > [data-slot='card-title']) { min-width: max-content; white-space: nowrap; }
	:global(.wchev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.days { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center; }
	.days li { display: grid; gap: 6px; justify-items: center; }
	.dl { font-size: 12px; font-weight: 600; color: var(--mute); }
	.dm { position: relative; width: var(--day-size); height: var(--day-size); border-radius: 50%; display: grid; place-items: center; font: 600 14px var(--font-sans); border: 2px solid transparent; background: var(--soft); }
	.days li[data-planned='kraft'] .dm, .days li[data-planned='ausdauer'] .dm { border-style: dashed; background: transparent; }
	.days li[data-planned='kraft'] .dm { border-color: var(--primary); }
	.days li[data-planned='ausdauer'] .dm { border-color: var(--info); }
	/* vor der Kontoerstellung: neutral, nichts wirkt verpasst (Einfach 3.1) */
	.days li[data-before] .dm { background: transparent; color: var(--mute); }
	.days li.today .dm { border: 2px solid var(--ink); }
	/* Erledigt = getönt mit Häkchen, nicht gefüllt (Verschlanken N7): Kraft --primary, Ausdauer --info */
	/* durchgezogen, auch wenn der Tag geplant war (sonst bliebe der gestrichelte Rand von data-planned) */
	.days li[data-kind='kraft'] .dm { background: var(--primary-soft); color: var(--primary-ink); border-color: var(--primary); border-style: solid; }
	.days li[data-kind='ausdauer'] .dm { background: var(--info-soft); color: var(--info-ink); border-color: var(--info); border-style: solid; }
	.wline { margin: 0; font-size: 15px; line-height: 1.4; color: var(--foreground); }
	.nw { white-space: nowrap; }
	.tpl-head { display: flex; align-items: center; gap: 12px; }
	.tpls { list-style: none; margin: 0; padding: 0; overflow: hidden; }
	.tpls li { display: flex; align-items: center; gap: 8px; min-height: var(--row-min-sub); padding: 6px 8px 6px 12px; }
	.tpls li + li { border-top: 1px solid var(--line); }
	.ttx { flex: 1; display: grid; min-width: 0; line-height: 1.25; }
	.ttx b { font-size: 16px; font-weight: 600; overflow-wrap: break-word; }
	.ttx small { font-size: 13px; color: var(--mute); }
	/* zwei Symbol-Ziele 44 × 44 (V13 b): Zeitbudget leise, Starten mit Rahmen in --primary-ink, nie gefüllt */
	.budget, .go { flex: none; width: 44px; height: 44px; min-height: 44px; padding: 0; display: grid; place-items: center; }
	.budget { border-color: transparent; background: transparent; color: var(--muted-foreground); }
	.budget :global(svg) { width: 20px; height: 20px; }
	.go { border: 1px solid var(--control-border); background: var(--card); color: var(--primary-ink); }
	.go :global(svg) { width: 18px; height: 18px; }
	.rgroup { margin-top: var(--section-gap); }
	.adopted { margin: 10px 2px 0; }
	.adjust, .all { margin-top: 4px; }
	.done-list { list-style: none; margin: 0; padding: 0; }
	.done-list li + li { border-top: 1px solid var(--line); }
	.done-list a { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); padding: 10px var(--card-pad); color: var(--ink); text-decoration: none; }
	.done-list a:active { background: var(--soft); }
	.dtx { flex: 1; display: grid; gap: 2px; min-width: 0; line-height: 1.25; }
	.dtx b { font-size: 17px; font-weight: 600; overflow-wrap: anywhere; }
	.dtx small { font-size: 14px; color: var(--mute); }
	.dtx .nw { white-space: nowrap; }
	.dtx .tl-eyebrow { color: var(--success-ink); }
	.done-list :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.again { display: flex; align-items: center; gap: 8px; padding: 0 10px 12px 14px; }
	:global(.start-tip) { margin-top: var(--section-gap); }
	:global(.tpl) h3 { margin: 0; font: var(--card-title-weight) 22px/1.05 var(--card-title-font); font-stretch: var(--card-title-stretch); text-transform: var(--card-title-case); color: var(--heading); overflow-wrap: break-word; }
	.meta { display: flex; align-items: center; gap: 4px; font-size: 14px; font-weight: 600; color: var(--mute); }
	.flow { margin: 0; font-size: 14px; line-height: 1.4; color: var(--mute); }
	.startrow { display: flex; align-items: center; gap: 8px; }
	.livenote { margin: 0; font-size: 15px; color: var(--mute); }
	/* Zeilen und Zeilengruppen (Gewicht, Weitere Routinen, Zuletzt) sind keine Karten (Ebene 1, Regel 3), sie sehen
	   nur so begrenzt aus wie die Akkordeon-Gruppen der Einstellungen */
	.rowbox { background: var(--card); border: var(--card-border-width) solid var(--line); border-radius: var(--card-radius); box-shadow: var(--card-shadow); }
	.recent { list-style: none; padding: 0; margin: var(--section-gap) 0 0; overflow: hidden; }
	.recent li a { display: flex; align-items: center; gap: 12px; padding: 8px var(--card-pad); font-size: 15px; color: var(--ink); text-decoration: none; min-height: var(--row-min-sub); }
	.recent li a:active { background: var(--soft); }
	.recent .txt { flex: 1; display: grid; gap: 1px; min-width: 0; }
	.recent .txt b { font-weight: 600; }
	.recent :global(.ico) { width: 20px; height: 20px; color: var(--icon); flex: none; }
	.recent :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.recent .sh { color: var(--mute); font-size: 14px; }
	.quick { display: flex; align-items: center; gap: 8px; margin-top: 12px; padding: 8px 8px 8px var(--card-pad); }
	.quick :global(.ico) { width: 20px; height: 20px; color: var(--icon); flex: none; }
	/* Beschriftung nie schmaler als ihr längstes Wort (bei 360 px schob sich sonst das Feld darüber) */
	.qlabel { display: block; flex: 1; min-width: min-content; font-size: 15px; font-weight: 600; }
	.kgfield { position: relative; flex: 0 1 132px; min-width: 96px; }
	.kgfield input { width: 100%; padding-right: 32px; font-weight: 600; color: var(--ink); }
	.kgfield input::placeholder { color: var(--muted-foreground); font-weight: 400; }
	.kgfield .unit { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-size: 15px; color: var(--muted-foreground); pointer-events: none; }
	.quick .secondary { flex: none; padding: 0 14px; }
	/* schmal (360 px): ohne Waage-Symbol, damit Feld und Platzhalter Platz haben */
	@media (max-width: 379px) { .quick :global(.ico) { display: none; } }
	.qerr { margin: 6px 2px 0; }
	.bodyrow { display: flex; align-items: center; gap: 10px; margin-top: 12px; min-height: var(--row-min); padding: 10px var(--card-pad); color: var(--ink); text-decoration: none; font-size: 15px; }
	.bodyrow:active { background: var(--soft); }
	.bodyrow .txt { flex: 1; }
	.bodyrow :global(.ico) { width: 20px; height: 20px; color: var(--icon); flex: none; }
	.bodyrow :global(.okc) { width: 18px; height: 18px; color: var(--success-ink); flex: none; }
	.bodyrow :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.lockedrow .unlock { flex: none; color: var(--info-ink); font-weight: 600; }
	.switch { display: grid; gap: 10px; }
	.switch p { margin: 0; font-size: 15px; }
</style>
