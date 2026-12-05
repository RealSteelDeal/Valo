<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loginError } from '$lib/safeSend';
	import { loadCatalog, cachedCatalog, loadLastValues, resolveTemplate, routines } from '$lib/data';
	import { planSeconds } from '$lib/budget';
	// Geschätzte Dauer aus den aufgelösten Blöcken (realistische Schätzung, nicht die gespeicherten Block-Minuten)
	const estMin = (r) => Math.round(planSeconds(r.blocks) / 60);
	import { adoptStandardPlan } from '$lib/onboard';
	import { readOutbox, onOutbox, flush, readUploaded, recentUploads } from '$lib/outbox';
	import { flushActivities, readActivityQueue, onActivityQueue, readUploadedActivities, recentActivityUploads } from '$lib/activityOutbox';
	import { claimDevice, vaultCleared } from '$lib/account';
	import { live, startSession } from '$lib/live.svelte.js';
	import { scheduleUploadCheck, releaseDevice } from '$lib/push';
	import { loadSessionStats, summaryParts } from '$lib/metrics';
	import { sessionEnergy } from '$lib/energy';
	import { readProfile, profileValues } from '$lib/profile';
	const kcalOf = (s, st) => sessionEnergy({ kind: s.kind, duration_min: s.duration_min, cardio: st?.cardio || [] }, profileValues(readProfile()))?.active;
	import { cachedPhaseLog, phaseAt, dayKey } from '$lib/phase';
	import { loadStatsData, cachedStatsData, buildEntries, buildActivities, weekSummary, weekStart } from '$lib/stats';
	import { readNotify } from '$lib/notify';
	import { goalLog, goalOf } from '$lib/goal';
	import { weekDays, todayPlan, doneParts, entryHref, outsideText } from '$lib/today';
	import { weekStreak } from '$lib/records';
	import { Button } from '$lib/components/ui/button';
	import KindIcon from '$lib/KindIcon.svelte';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Progress } from '$lib/components/ui/progress';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Flame from '@lucide/svelte/icons/flame';
	import Play from '@lucide/svelte/icons/play';
	import Clock from '@lucide/svelte/icons/clock';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import Wifi from '@lucide/svelte/icons/wifi';
	import WifiOff from '@lucide/svelte/icons/wifi-off';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Check from '@lucide/svelte/icons/check';
	import Scale from '@lucide/svelte/icons/scale';
	import { bodyLog, logWeight, measureValue, series, movingAverage, profileFromLog } from '$lib/body';
	import OkText from '$lib/OkText.svelte';
	import BudgetSheet from '$lib/BudgetSheet.svelte';
	import Timer from '@lucide/svelte/icons/timer';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import History from '@lucide/svelte/icons/rotate-ccw-clock';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Wordmark from '$lib/Wordmark.svelte';
	import { holder } from '$lib/gesture';
	import { waveClick, dueMoments, readMoments, writeMoments, traceBorder, reducedMotion } from '$lib/motion';
	import { unlockAudio } from '$lib/sound';
	import TipCard from '$lib/TipCard.svelte';
	import { pickTips, tipContext } from '$lib/tips';
	import { coach } from '$lib/coach';

	let user = $state(pb.authStore.isValid ? pb.authStore.record : null);
	let email = $state('');
	let password = $state('');
	let error = $state('');
	let catalog = $state(cachedCatalog());
	let recent = $state([]);
	let recentStats = $state({});
	let outbox = $state(readOutbox());
	let uploaded = $state(readUploaded());
	let online = $state(true);
	let gLog = $state(goalLog.get());
	let body = $state(bodyLog.get());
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
		flashFx('weighed', 900); // D8 b
	}
	let statsData = $state(cachedStatsData()); // letzter Stand sofort, damit die Woche nicht erst bei 0 steht
	// Gerade hochgeladene zählen, bis der Auswertungsstand sie enthält (sonst springt „erledigt“ kurz zurück).
	const entries = $derived(statsData ? buildEntries(statsData, [...outbox, ...recentUploads(uploaded, statsData.at)], catalog) : []);
	// Aktivitäten außerhalb (P4-2): Server + Warteschlange + eben hochgeladene (bis der Auswertungsstand sie kennt).
	let actQueue = $state(readActivityQueue());
	let actUploaded = $state(readUploadedActivities());
	const activities = $derived(buildActivities(statsData, actQueue, recentActivityUploads(actUploaded, statsData?.at)));
	// Fenster bis zur ersten Einheit, damit die Serie nicht bei 26 Wochen stehen bleibt
	const span = $derived(entries.length ? Math.round((weekStart(today) - weekStart(new Date(Math.min(...entries.map((e) => +new Date(e.started)))))) / (7 * 86400000)) + 1 : 1);
	const weeks = $derived(weekSummary(entries, { goal: goalOf(gLog, catalog.templates), now: today, weeks: Math.max(26, span), activities }));
	const week = $derived(weeks.at(-1));
	const streak = $derived(weekStreak(weeks));
	const plan = $derived(readNotify(user?.notify).plan);
	const shown = $derived(routines(catalog.templates));
	// Phase nur noch für Vorlagen im Format 1 (Konto ohne eigene Routinen).
	const phaseKey = $derived(user ? phaseAt(cachedPhaseLog(), today) : 'a');
	// Kalender und Heute-Karte aus denselben Einträgen (today.js), damit „erledigt“ überall gleich ist.
	const days = $derived(weekDays({ entries, plan, list: shown, now: today, activities }));
	const todayState = $derived(todayPlan({ entries, plan, list: shown, now: today }));
	const todayEntry = $derived(todayState.next?.entry || null);
	const todayRoutine = $derived(todayState.next?.routine || null);
	// Alles Geplante erledigt: „Nochmal starten“ wiederholt die Routine der zuletzt erledigten Einheit. Ohne sie
	// (ohne Routine nachgetragen, archiviert) kein „Nochmal“: Die Plan-Routine steht dann unter „Weitere Routinen“.
	const againRoutine = $derived(todayState.next ? null : todayState.done.map((s) => shown.find((t) => t.id === s.done.template)).filter(Boolean).at(-1) || null);
	const runningToday = $derived(!!live.s && !!todayRoutine && (live.s.plan?.tplId ? live.s.plan.tplId === todayRoutine.id : live.s.tplKey === todayRoutine.key));
	const hasToday = $derived(!!todayRoutine || todayState.done.length > 0);
	const others = $derived(shown.filter((t) => t.id !== (todayRoutine || againRoutine)?.id));
	let adopted = $state(false);
	const greeting = $derived.by(() => { const h = today.getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'; });
	const dateLabel = $derived(today.toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' }));

	// Einmalige Momente (Konzept Animationen, motion.js): Lichtlauf um die Heute-Karte (D3, einmal je Trainingstag),
	// „Erledigt“ (D4, je Einheit einmal), Wochenziel (C2 + C4 + D10, einmal je Woche), Zone-2-Soll (D9), Gewicht
	// eingetragen (D8), Upload fertig (D15). Erst mit einem Auswertungsstand, sonst feierte ein später Abruf Altes.
	let fx = $state({ today: false, done: [], week: false, zone2: false, weighed: false, uploaded: false });
	let goalReached = $state(false); // „Wochenziel erreicht“ bleibt nach dem Moment für diesen Besuch stehen
	const fxTimers = {};
	function flashFx(kind, ms) {
		fx[kind] = true;
		clearTimeout(fxTimers[kind]);
		fxTimers[kind] = setTimeout(() => { fx[kind] = false; }, ms);
	}
	let todayCard = $state(null);
	let weekCard = $state(null);
	$effect(() => {
		if (!user || !statsData || !week) return;
		const { due, next } = dueMoments(readMoments(), {
			day: todayKey,
			week: dayKey(weekStart(today)),
			planned: !!todayRoutine && !live.s,
			doneIds: todayState.done.map((x) => x.done.id),
			kraftMet: !!week.kraftSoll && week.kraft >= week.kraftSoll,
			zone2Met: !!week.soll && week.zone2 >= week.soll
		});
		writeMoments(next);
		if (due.done.length) { fx.done = due.done; setTimeout(() => (fx.done = []), 1200); }
		if (due.week) { fx.week = true; goalReached = true; }
		if (due.zone2) flashFx('zone2', 1200);
		if (due.today) flashFx('today', 1200);
	});
	// Rand-Licht erst, wenn die Karte im DOM steht (traceBorder misst sie)
	$effect(() => { if (fx.today && todayCard) return traceBorder(todayCard, { mode: 'run', ms: 1000, delay: 200 }); });
	$effect(() => { if (fx.week && weekCard) return traceBorder(weekCard, { mode: 'fill', ms: 1200, delay: 700 }); });
	// D15 b: Upload fertig (Warteschlange leer, online) → Wolke mit Haken leuchtet kurz
	let hadOutbox = readOutbox().length > 0;
	$effect(() => {
		const n = outbox.length;
		if (hadOutbox && !n && online) flashFx('uploaded', 1500);
		hadOutbox = n > 0;
	});

	pb.authStore.onChange(() => {
		user = pb.authStore.isValid ? pb.authStore.record : null;
		statsData = cachedStatsData();
		uploaded = readUploaded();
		actQueue = readActivityQueue();
		actUploaded = readUploadedActivities();
		body = bodyLog.get(); // nach dem Anmelden: Verlauf aus dem Konto statt leer
		gLog = goalLog.get();
	});

	async function load() {
		if (!pb.authStore.isValid) return;
		catalog = await loadCatalog();
		adoptStandardPlan().then((res) => {
			if (res.catalog) catalog = res.catalog;
			if (res.created) adopted = true;
		});
		loadLastValues();
		try {
			recent = (await pb.collection('sessions').getList(1, 3, { sort: '-started' })).items;
			loadSessionStats(recent.map((x) => x.id)).then((st) => (recentStats = st));
		} catch { /* offline */ }
		flush();
		flushActivities();
		goalLog.sync();
		bodyLog.sync();
		statsData = await loadStatsData();
		actUploaded = readUploadedActivities();
	}

	async function login(e) {
		e.preventDefault();
		error = '';
		let auth;
		try {
			auth = await pb.collection('users').authWithPassword(email, password);
		} catch (e) {
			error = loginError(e, navigator.onLine);
			return;
		}
		password = '';
		// Anderes Konto als zuletzt auf diesem Gerät: dessen lokale Daten sind weg, also frisch starten.
		if (claimDevice(auth.record.id)) { await Promise.all([releaseDevice(), vaultCleared()]); location.replace('/'); return; }
		pickStartTip();
		await load();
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

	onMount(() => {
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
		const unBody = bodyLog.on((v) => (body = v));
		const wake = () => { if (document.visibilityState === 'visible') today = new Date(); };
		document.addEventListener('visibilitychange', wake);
		pickStartTip();
		load();
		return () => { removeEventListener('online', on); removeEventListener('offline', off); un(); unAct(); unGoal(); unBody(); document.removeEventListener('visibilitychange', wake); };
	});
</script>

<main>
	{#if !user}
		<div class="login-wrap">
			<h1 class="brand"><Wordmark /></h1>
			<p class="mute">Melde dich an, um Einheiten zu erfassen.</p>
			<form class="card login" onsubmit={login} data-unsaved={email || password ? '' : undefined}>
				<label>E-Mail <input type="email" bind:value={email} autocomplete="username" required /></label>
				<label>Passwort <input type="password" bind:value={password} autocomplete="current-password" required /></label>
				<button class="primary">Anmelden</button>
				{#if error}<p role="alert" class="err">{error}</p>{/if}
			</form>
			<nav class="legal" aria-label="Rechtliches"><a href="/datenschutz">Datenschutz</a><a href="/ueber">Über die App</a></nav>
		</div>
	{:else}
		<PageHeader title={greeting} eyebrow={dateLabel} class="top">
			{#snippet extra()}
			<div class="sync" role="status">
				<Badge variant={outbox.length ? 'secondary' : 'outline'} class={['h-7 gap-1.5 px-2.5 text-[13px]', fx.uploaded && "tl-glow tl-glow--ok"]}>
					{#if outbox.length}<CloudUpload />{:else if fx.uploaded}<Check class="tl-draw" />{:else if online}<Wifi />{:else}<WifiOff />{/if}
					{fx.uploaded && !outbox.length ? 'Hochgeladen' : online ? 'Online' : 'Offline'}
				</Badge>
				<span class="mute">
					{#if !online}<span class="tl-rise offline-in">Einheiten werden später hochgeladen</span>{/if}
					{#if outbox.length}{!online ? ' · ' : ''}{outbox.length} {outbox.length === 1 ? 'Einheit wartet' : 'Einheiten warten'} auf Upload{/if}
					{#if outbox[0]?.error} · Fehler: {outbox[0].error}{/if}
				</span>
			</div>
			{/snippet}
		</PageHeader>

		{#if live.s}
			<Button href="/einheit" size="lg" class="resume primary mt-5 h-12 w-full justify-between">
				<span class="flex min-w-0 items-center gap-2"><Play class="size-5" />{live.s.ended ? 'Einheit abschließen' : 'Einheit fortsetzen'}</span>
				<ChevronRight class="size-6" />
			</Button>
		{/if}

		<Card.Root bind:ref={weekCard} class="week relative mt-5 gap-3 py-(--card-pad)" aria-labelledby="week-title" data-fx={fx.week ? 'week' : undefined}>
			<Card.Header class="whead px-(--card-pad)">
				<Card.Title><h2 id="week-title" class="tl-card-title">Diese Woche</h2></Card.Title>
				{#if streak}<Card.Action><Badge class="streak h-7 gap-1 bg-primary-soft text-primary-ink" title="Wochen in Folge mit erfülltem Kraft-Soll"><Flame class="flame" /><span class="roll-s">{streak}</span> {streak === 1 ? 'Woche' : 'Wochen'} in Folge</Badge></Card.Action>{/if}
			</Card.Header>
			<Card.Content class="grid gap-3 px-(--card-pad)">
				<ol class="days" aria-label="Trainingstage dieser Woche">
					{#each days as d (d.label)}
						<li class:today={d.today} data-kind={d.kind} data-planned={d.planned} title={d.plan || undefined} aria-label="{d.label} {d.date}.{d.kind ? `: ${d.kind === 'kraft' ? 'Krafttag' : 'Ausdauer'} erledigt` : d.plan ? ` – geplant ${d.plan.slice(d.label.length + 2)}` : ''}{d.outside ? `, ${outsideText(d.outside)}` : ''}">
							<span class="dl">{d.label}</span>
							<span class="dm" aria-hidden="true">{#if d.kind}<Check class={['size-4', fx.week && d.today && "tl-draw"]} strokeWidth={3} />{:else}{d.date}{/if}{#if d.outside}<span class="tl-art-dot" data-outside={d.outside}></span>{/if}</span>
						</li>
					{/each}
				</ol>
				{#if week}
					<div class="kpis">
						<div class="kpi kraft">
							<span class="k"><Dumbbell />Kraft</span>
							<b><span class="roll-k">{week.kraft}</span>{#if week.kraftSoll}<small>/{week.kraftSoll}</small>{/if}</b>
							<Progress value={week.kraftSoll ? Math.min(100, (week.kraft / week.kraftSoll) * 100) : 0} class="h-1.5 [&>[data-slot=progress-indicator]]:bg-primary" aria-label="Krafttage" />
							{#if goalReached}<small class="sub goalok" role="status"><Check class="size-3.5" aria-hidden="true" />Wochenziel erreicht</small>{/if}
						</div>
						<div class="kpi" class:tl-glow={fx.zone2}>
							<span class="k"><HeartPulse />Zone 2</span>
							<b>{Math.round(week.zone2)}<small>{week.soll ? `/${week.soll}` : ''} min</small></b>
							<Progress value={week.soll ? Math.min(100, (week.zone2 / week.soll) * 100) : 0} class="h-1.5 [&>[data-slot=progress-indicator]]:bg-[var(--c-z2)]" aria-label="Zone 2" />
						</div>
						<div class="kpi">
							<span class="k"><Sparkles />Weitere</span>
							<b>{week.bonus}<small>{' '}{week.bonus === 1 ? 'Einheit' : 'Einheiten'}</small></b>
							{#if week.outsideCount}<small class="sub">davon {week.outsideCount}&nbsp;außerhalb</small>{/if}
						</div>
					</div>
				{/if}
			</Card.Content>
		</Card.Root>

		<section class="bodyq">
			<SectionTitle icon={Scale} title="Körper" />
			{#if todayKg != null}
				<a class="card bodyrow" class:tl-glow={fx.weighed} class:tl-glow--ok={fx.weighed} href="/koerper">
					<Scale class="ico" aria-hidden="true" />
					<span class="txt">Heute <b>{kgText(todayKg)} kg</b>{#if kgAvg != null}<span class="mute">{' · '}Ø 7 Tage {kgText(kgAvg)} kg</span>{/if}</span>
					<Check class={['okc', fx.weighed && "tl-draw"]} aria-label="eingetragen" />
					<ChevronRight class="chev" aria-hidden="true" />
				</a>
			{:else}
				<form class="card quick" data-unsaved={quickKg.trim() ? '' : undefined} onsubmit={(e) => { e.preventDefault(); quickSave(); }}>
					<label>Gewicht heute (kg) <input inputmode="decimal" bind:value={quickKg} placeholder={kgSeries.length ? kgText(kgSeries.at(-1).value) : 'z. B. 75,5'} aria-label="Gewicht heute in kg" /></label>
					<button class="primary">Eintragen</button>
				</form>
				{#if quickErr}<p class="mute" role="alert"><OkText text={quickErr} ok={false} /></p>{/if}
			{/if}
		</section>

		<section>
			{#if hasToday}<SectionTitle icon={CalendarCheck} title="Heute" />{/if}
			{#if todayState.done.length}
				<Card.Root class="today-done gap-0 py-0" data-state="done">
					<ul class="done-list">
						{#each todayState.done as slot (slot.done.id)}
							{@const e = slot.done}
							<li class:fresh={fx.done.includes(e.id)}>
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
				<Card.Root bind:ref={todayCard} class="tpl today-card planned tl-hero gap-3 pb-(--card-pad)" data-state="planned">
					<Card.Content class="grid gap-3 px-(--card-pad)">
						<div class="tpl-head">
							<KindIcon kind={todayRoutine.kind} />
							<div class="grid gap-1">
								<p class="tl-eyebrow">Heute · {todayEntry.time}</p>
								<h3>{todayRoutine.name}</h3>
								<span class="meta"><Clock class="size-3.5" />ca. {estMin(r)} min</span>
							</div>
						</div>
						<ol class="flow">{#each r.blocks as b (b.id)}<li>{b.name}</li>{/each}</ol>
						{#if runningToday}
							<!-- Diese Routine läuft gerade: „Weiter“ statt gesperrtem Start, Hauptaktion bleibt „fortsetzen“ oben. -->
							<Button href="/einheit" variant="outline" size="lg" class="h-12 w-full"><Play class="size-5" />{live.s.ended ? 'Abschließen' : 'Weiter'}</Button>
						{:else}
							<Button size="lg" class="primary tl-wave h-12 w-full" disabled={!!live.s} aria-label="{todayRoutine.name} starten" onclick={(e) => { waveClick(e); start(todayRoutine); }}>
								{#if !live.s}<Play class="size-5" />{/if}{live.s ? 'Andere Einheit läuft' : 'Starten'}
							</Button>
							<Button variant="outline" class="short h-11 w-full text-[15px]" disabled={!!live.s} onclick={() => (budgetFor = todayRoutine)}><Timer />Wenig Zeit?</Button>
						{/if}
					</Card.Content>
				</Card.Root>
			{/if}
			<TipCard tip={startTip} class="start-tip" />
			<SectionTitle icon={ListChecks} title={hasToday ? 'Weitere Routinen' : 'Training starten'} class={hasToday || startTip ? 'gap' : ''} />
			{#if !catalog.templates.length}
				<p class="mute">Routinen werden geladen …</p>
			{/if}
			{#if others.length}
				<ul class="tpls card">
					{#each others as t (t.id)}
						{@const r = resolveTemplate(t, phaseKey, catalog.exercises)}
						<li class="tpl">
							<KindIcon kind={t.kind} size="sm" />
							<span class="ttx"><b>{t.name}</b><small>ca. {estMin(r)} min · {r.blocks.length} {r.blocks.length === 1 ? 'Block' : 'Blöcke'}</small></span>
							<button class="budget" disabled={!!live.s} aria-label="Wenig Zeit für {t.name}?" onclick={() => (budgetFor = t)}><Timer aria-hidden="true" /></button>
							<button class="go" disabled={!!live.s} aria-label="{t.name} starten" onclick={() => start(t)}><Play aria-hidden="true" /><span class="golabel">Starten</span></button>
						</li>
					{/each}
				</ul>
			{/if}
			{#if adopted}<p class="mute adopted" role="status"><OkText text="Standardplan übernommen – anpassbar unter Routinen & Wochenplan" ok /></p>{/if}
			<Button href="/plan" variant="outline" class="adjust mt-3 w-full"><SlidersHorizontal />Routinen & Wochenplan</Button>
		</section>

		<section>
			<SectionTitle icon={History} title="Letzte Einheiten" />
			{#if recent.length}
				<ul class="recent">
					{#each recent as s (s.id)}
							<li>
							<a href="/einheiten/bearbeiten?id={encodeURIComponent(s.id)}" aria-label="Einheit vom {fmtDate(s.started)} bearbeiten">
								<KindIcon kind={s.kind} size="sm" />
								<span class="txt">
									<b>{fmtDate(s.started)}</b>
									<span>{[s.kind === 'kraft' ? 'Kraft' : 'Ausdauer', `${s.duration_min} min`, ...summaryParts({ kind: s.kind, sets: recentStats[s.id]?.sets, setsPlanned: s.sets_planned, zone2: recentStats[s.id]?.zone2, kcal: recentStats[s.id] && kcalOf(s, recentStats[s.id]) })].join(' · ')}</span>
									<span class="sh">{s.rpe ? `Anstrengung ${s.rpe}/10 · ` : ''}Schulter {s.shoulder}</span>
								</span>
								<ChevronRight class="chev" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
				<Button href="/einheiten/" variant="outline" class="all mt-3 w-full">Alle Einheiten</Button>
			{:else}
				<p class="mute">Noch keine Einheit hochgeladen.</p>
			{/if}
		</section>

	{/if}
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
	.days { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center; }
	.days li { display: grid; gap: 6px; justify-items: center; }
	.dl { font-size: 12px; font-weight: 600; color: var(--mute); }
	.dm { position: relative; width: var(--day-size); height: var(--day-size); border-radius: 50%; display: grid; place-items: center; font: 600 14px var(--font-sans); border: 2px solid transparent; background: var(--soft); }
	.days li[data-planned='kraft'] .dm, .days li[data-planned='ausdauer'] .dm { border-style: dashed; background: transparent; }
	.days li[data-planned='kraft'] .dm { border-color: var(--primary); }
	.days li[data-planned='ausdauer'] .dm { border-color: var(--info); }
	.days li.today .dm { border: 2px solid var(--ink); }
	.days li[data-kind='kraft'] .dm { background: var(--primary); color: var(--primary-foreground); border-color: var(--primary); }
	.days li[data-kind='ausdauer'] .dm { background: var(--info); color: var(--on-info); border-color: var(--info); }
	.kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
	.kpi { display: grid; gap: 6px; align-content: start; padding: 10px; border-radius: var(--radius-control); background: var(--soft); }
	.kpi .k { display: flex; align-items: center; gap: 4px; min-width: 0; font-size: 11px; font-weight: 600; color: var(--mute); text-transform: uppercase; letter-spacing: .05em; }
	.kpi .k :global(svg) { width: 14px; height: 14px; flex: none; }
	.kpi b { font: 700 var(--num-md)/1 var(--disp); font-variant-numeric: tabular-nums; }
	.kpi small { font: 500 12px var(--font-sans); color: var(--mute); }
	.kpi .sub { line-height: 1.25; }
	section { margin-top: var(--section-gap); }
	.tpl-head { display: flex; align-items: center; gap: 12px; }
	:global(.tl-section-head.gap) { margin-top: var(--section-gap); }
	.tpls { list-style: none; margin: 0; padding: 0; overflow: hidden; }
	.tpls li { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); padding: 8px 10px 8px 12px; }
	.tpls li + li { border-top: 1px solid var(--line); }
	.ttx { flex: 1; display: grid; min-width: 0; line-height: 1.25; }
	.ttx b { font-size: 16px; font-weight: 600; overflow-wrap: break-word; }
	.ttx small { font-size: 13px; color: var(--mute); }
	.go { flex: none; gap: 6px; padding: 0 14px; min-height: 44px; }
	.go :global(svg) { width: 16px; height: 16px; }
	/* Unter 390 px nur das Icon (Name im aria-label), sonst bricht der Routinenname in einer zu schmalen Spalte. */
	@media (max-width: 389px) {
		.go { width: 44px; padding: 0; }
		.go .golabel { display: none; }
	}
	.budget { flex: none; width: 44px; padding: 0; margin-right: -4px; color: var(--mute); }
	.budget :global(svg) { width: 20px; height: 20px; }
	.adopted { margin: 10px 2px 0; }
	.done-list { list-style: none; margin: 0; padding: 0; }
	.done-list li + li { border-top: 1px solid var(--line); }
	.done-list a { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); padding: 10px var(--card-pad); color: var(--ink); text-decoration: none; }
	.done-list a:active { background: var(--soft); }
	/* Momente (Konzept Animationen): C2 b + C4 b + D10 c Wochenziel, D4 b Erledigt, D8 b Gewicht, F6 b Offline */
	:global(.week[data-fx='week']) .days li.today .dm { animation: tl-spring var(--dur-slow) var(--ease-spring) both; }
	:global(.week[data-fx='week']) .kraft .roll-k { display: inline-block; animation: tl-roll 450ms var(--ease-out) 150ms both; }
	:global(.week[data-fx='week']) .kraft :global([data-slot='progress-indicator']) { animation: kraft-fill 400ms var(--ease-out) 150ms both; }
	@keyframes kraft-fill { from { transform: translateX(-100%); } }
	.goalok { display: inline-flex; align-items: center; gap: 4px; color: var(--success-ink); font-weight: 600; animation: tl-rise 300ms var(--ease-out) 350ms both; }
	:global(.week[data-fx='week'] .streak) .roll-s { display: inline-block; animation: tl-roll 450ms var(--ease-out) 550ms both; }
	:global(.week[data-fx='week'] .streak .flame) { animation: flame-grow 600ms var(--ease-out) 550ms both; }
	@keyframes flame-grow { 50% { transform: scale(1.35); } 100% { transform: scale(1); } }
	.done-list li.fresh { animation: tl-fade-in 200ms var(--ease-out) both; }
	.done-list li.fresh :global(.ok-icon) { stroke-dasharray: 24; animation: tl-draw var(--dur-draw) var(--ease-out) 150ms both; }
	.done-list li.fresh { position: relative; }
	.done-list li.fresh::after { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: 0; box-shadow: inset 0 0 0 2px var(--success), 0 0 var(--glow-blur) var(--glow-spread) var(--success); animation: tl-glow var(--dur-glow) var(--ease-out) both; }
	.offline-in { display: inline-block; --rise-from: -8px; --rise-ms: 240ms; }
	@media (prefers-reduced-motion: reduce) {
		:global(.week[data-fx='week']) .days li.today .dm, :global(.week[data-fx='week']) .kraft .roll-k, :global(.week[data-fx='week']) .kraft :global([data-slot='progress-indicator']),
		:global(.week[data-fx='week'] .streak) .roll-s, :global(.week[data-fx='week'] .streak .flame), .done-list li.fresh :global(.ok-icon) { animation: none; }
		.goalok { animation-name: tl-fade-in; }
	}
	.dtx { flex: 1; display: grid; gap: 2px; min-width: 0; line-height: 1.25; }
	.dtx b { font-size: 17px; font-weight: 600; overflow-wrap: anywhere; }
	.dtx small { font-size: 14px; color: var(--mute); }
	.dtx .nw { white-space: nowrap; }
	.dtx .tl-eyebrow { color: var(--success-ink); }
	.done-list :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.again { display: flex; align-items: center; gap: 8px; padding: 0 10px 12px 14px; }
	:global(.today-done) + :global(.today-card) { margin-top: 12px; }
	:global(.start-tip) { margin-top: 12px; }
	:global(.start-tip:first-child) { margin-top: 0; }
	:global(.tpl) h3 { margin: 0; font: var(--card-title-weight) 22px/1.05 var(--card-title-font); font-stretch: var(--card-title-stretch); text-transform: var(--card-title-case); color: var(--heading); overflow-wrap: break-word; }
	.meta { display: flex; align-items: center; gap: 4px; font-size: 14px; font-weight: 600; color: var(--mute); }
	.flow { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
	.flow li { font-size: 13px; font-weight: 500; padding: 3px 10px; border-radius: var(--chip-radius); background: var(--soft); color: var(--mute); }
	.recent { list-style: none; padding: 0; margin: 0; background: var(--card); border: var(--card-border-width) solid var(--line); border-radius: var(--card-radius); overflow: hidden; }
	.recent li a { display: flex; align-items: center; gap: 12px; padding: 10px var(--card-pad); font-size: 15px; color: var(--ink); text-decoration: none; min-height: var(--row-min-sub); }
	.recent li a:active { background: var(--soft); }
	.recent .txt { flex: 1; display: grid; gap: 1px; }
	.recent :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.recent li + li { border-top: 1px solid var(--line); }
	.recent .sh { color: var(--mute); font-size: 14px; }
	.quick { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: end; padding: var(--card-pad); }
	.quick label { font-size: 13px; color: var(--mute); }
	.quick input { width: 100%; font-weight: 600; color: var(--ink); }
	.bodyrow { display: flex; align-items: center; gap: 10px; min-height: var(--row-min); padding: 10px var(--card-pad); color: var(--ink); text-decoration: none; font-size: 15px; }
	.bodyrow:active { background: var(--soft); }
	.bodyrow .txt { flex: 1; }
	.bodyrow :global(.ico) { width: 20px; height: 20px; color: var(--icon); flex: none; }
	.bodyrow :global(.okc) { width: 18px; height: 18px; color: var(--success-ink); flex: none; }
	.bodyrow :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
</style>
