<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loadCatalog, cachedCatalog, loadLastValues, resolveTemplate, routines } from '$lib/data';
	import { planSeconds } from '$lib/budget';
	// Geschätzte Dauer aus den aufgelösten Blöcken (realistische Schätzung, nicht die gespeicherten Block-Minuten)
	const estMin = (r) => Math.round(planSeconds(r.blocks) / 60);
	import { adoptStandardPlan } from '$lib/onboard';
	import { readOutbox, onOutbox, flush } from '$lib/outbox';
	import { claimDevice } from '$lib/account';
	import { live, startSession } from '$lib/live.svelte.js';
	import { scheduleUploadCheck, releaseDevice } from '$lib/push';
	import { loadSessionStats, summaryParts } from '$lib/metrics';
	import { sessionEnergy } from '$lib/energy';
	import { readProfile, profileValues } from '$lib/profile';
	const kcalOf = (s, st) => sessionEnergy({ kind: s.kind, duration_min: s.duration_min, cardio: st?.cardio || [] }, profileValues(readProfile()))?.active;
	import { cachedPhaseLog, phaseAt, dayKey } from '$lib/phase';
	import { loadStatsData, cachedStatsData, buildEntries, weekSummary, weekStart } from '$lib/stats';
	import { readNotify } from '$lib/notify';
	import { goalLog, goalOf } from '$lib/goal';
	import { routineFor, planForDay } from '$lib/schedule';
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
	}
	let statsData = $state(cachedStatsData()); // letzter Stand sofort, damit die Woche nicht erst bei 0 steht
	const entries = $derived(statsData ? buildEntries(statsData, outbox, catalog) : []);
	// Fenster bis zur ersten Einheit, damit die Serie nicht bei 26 Wochen stehen bleibt
	const span = $derived(entries.length ? Math.round((weekStart(today) - weekStart(new Date(Math.min(...entries.map((e) => +new Date(e.started)))))) / (7 * 86400000)) + 1 : 1);
	const weeks = $derived(weekSummary(entries, { goal: goalOf(gLog, catalog.templates), now: today, weeks: Math.max(26, span) }));
	const week = $derived(weeks.at(-1));
	const streak = $derived(weekStreak(weeks));
	const plan = $derived(readNotify(user?.notify).plan);
	const shown = $derived(routines(catalog.templates));
	// Phase nur noch für Vorlagen im Format 1 (Konto ohne eigene Routinen).
	const phaseKey = $derived(user ? phaseAt(cachedPhaseLog(), today) : 'a');
	const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
	const days = $derived.by(() => {
		const mon = weekStart(today);
		return DAYS.map((label, i) => {
			const d = new Date(mon);
			d.setDate(d.getDate() + i);
			const done = entries.filter((e) => dayKey(new Date(e.started)) === dayKey(d));
			const entry = planForDay(plan, d);
			const routine = routineFor(entry, shown);
			return {
				label,
				date: d.getDate(),
				today: dayKey(d) === dayKey(today),
				kind: done.some((e) => e.kind === 'kraft') ? 'kraft' : done.length ? 'ausdauer' : '',
				planned: entry ? routine?.kind || entry.kind : '',
				plan: entry ? `${label}: ${routine?.name || (entry.kind === 'kraft' ? 'Krafttag' : 'Ausdauertag')}, ${entry.time}` : ''
			};
		});
	});
	const todayEntry = $derived(planForDay(plan, today));
	const todayRoutine = $derived(routineFor(todayEntry, shown));
	const others = $derived(shown.filter((t) => t.id !== todayRoutine?.id));
	let adopted = $state(false);
	const greeting = $derived.by(() => { const h = today.getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'; });
	const dateLabel = $derived(today.toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' }));

	pb.authStore.onChange(() => {
		user = pb.authStore.isValid ? pb.authStore.record : null;
		statsData = cachedStatsData();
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
		goalLog.sync();
		bodyLog.sync();
		statsData = await loadStatsData();
	}

	async function login(e) {
		e.preventDefault();
		error = '';
		try {
			const auth = await pb.collection('users').authWithPassword(email, password);
			password = '';
			// Anderes Konto als zuletzt auf diesem Gerät: dessen lokale Daten sind weg, also frisch starten.
			if (claimDevice(auth.record.id)) { await releaseDevice(); location.replace('/'); return; }
			pickStartTip();
			await load();
		} catch {
			error = 'Anmeldung fehlgeschlagen. E-Mail und Passwort prüfen.';
		}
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
		const un = onOutbox((items) => { outbox = items; if (!items.length) load(); });
		const unGoal = goalLog.on((v) => (gLog = v));
		const unBody = bodyLog.on((v) => (body = v));
		const wake = () => { if (document.visibilityState === 'visible') today = new Date(); };
		document.addEventListener('visibilitychange', wake);
		pickStartTip();
		load();
		return () => { removeEventListener('online', on); removeEventListener('offline', off); un(); unGoal(); unBody(); document.removeEventListener('visibilitychange', wake); };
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
		</div>
	{:else}
		<PageHeader title={greeting} eyebrow={dateLabel} class="top">
			{#snippet extra()}
			<div class="sync" role="status">
				<Badge variant={outbox.length ? 'secondary' : 'outline'} class="h-7 gap-1.5 px-2.5 text-[13px]">
					{#if outbox.length}<CloudUpload />{:else if online}<Wifi />{:else}<WifiOff />{/if}
					{online ? 'Online' : 'Offline'}
				</Badge>
				<span class="mute">
					{#if !online}Einheiten werden später hochgeladen{/if}
					{#if outbox.length}{!online ? ' · ' : ''}{outbox.length} {outbox.length === 1 ? 'Einheit wartet' : 'Einheiten warten'} auf Upload{/if}
					{#if outbox[0]?.error} · Fehler: {outbox[0].error}{/if}
				</span>
			</div>
			{/snippet}
		</PageHeader>

		{#if live.s}
			<Button href="/einheit" size="lg" class="resume primary mt-5 h-14 w-full justify-between text-[17px]">
				<span class="flex items-center gap-2"><Play class="size-5" />{live.s.ended ? 'Einheit abschließen' : 'Laufende Einheit fortsetzen'}</span>
				<ChevronRight class="size-6" />
			</Button>
		{/if}

		<Card.Root class="week mt-5 gap-4 py-4" aria-labelledby="week-title">
			<Card.Header class="whead px-4">
				<Card.Title><h2 id="week-title" class="tl-card-title">Diese Woche</h2></Card.Title>
				{#if streak}<Card.Action><Badge class="streak h-7 gap-1 bg-primary-soft text-primary-ink" title="Wochen in Folge mit erfülltem Kraft-Soll"><Flame />{streak} {streak === 1 ? 'Woche' : 'Wochen'} in Folge</Badge></Card.Action>{/if}
			</Card.Header>
			<Card.Content class="grid gap-4 px-4">
				<ol class="days" aria-label="Trainingstage dieser Woche">
					{#each days as d (d.label)}
						<li class:today={d.today} data-kind={d.kind} data-planned={d.planned} title={d.plan || undefined} aria-label="{d.label} {d.date}.{d.kind ? `: ${d.kind === 'kraft' ? 'Krafttag' : 'Ausdauer'} erledigt` : d.plan ? ` – geplant ${d.plan.slice(d.label.length + 2)}` : ''}">
							<span class="dl">{d.label}</span>
							<span class="dm" aria-hidden="true">{#if d.kind}<Check class="size-4" strokeWidth={3} />{:else}{d.date}{/if}</span>
						</li>
					{/each}
				</ol>
				{#if week}
					<div class="kpis">
						<div class="kpi">
							<span class="k"><Dumbbell />Kraft</span>
							<b>{week.kraft}{#if week.kraftSoll}<small>/{week.kraftSoll}</small>{/if}</b>
							<Progress value={week.kraftSoll ? Math.min(100, (week.kraft / week.kraftSoll) * 100) : 0} class="h-1.5 [&>[data-slot=progress-indicator]]:bg-primary" aria-label="Krafttage" />
						</div>
						<div class="kpi">
							<span class="k"><HeartPulse />Zone 2</span>
							<b>{Math.round(week.zone2)}<small>{week.soll ? `/${week.soll}` : ''} min</small></b>
							<Progress value={week.soll ? Math.min(100, (week.zone2 / week.soll) * 100) : 0} class="h-1.5 [&>[data-slot=progress-indicator]]:bg-[var(--c-z2)]" aria-label="Zone 2" />
						</div>
						<div class="kpi">
							<span class="k"><Sparkles />Extra</span>
							<b>{week.bonus}<small>&nbsp;{week.bonus === 1 ? 'Tag' : 'Tage'}</small></b>
						</div>
					</div>
				{/if}
			</Card.Content>
		</Card.Root>

		<section class="bodyq">
			<SectionTitle icon={Scale} title="Körper" />
			{#if todayKg != null}
				<a class="card bodyrow" href="/koerper">
					<Scale class="ico" aria-hidden="true" />
					<span class="txt">Heute <b>{kgText(todayKg)} kg</b>{#if kgAvg != null}<span class="mute">{' · '}Ø 7 Tage {kgText(kgAvg)} kg</span>{/if}</span>
					<Check class="okc" aria-label="eingetragen" />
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
			{#if todayRoutine}
				{@const r = resolveTemplate(todayRoutine, phaseKey, catalog.exercises)}
				<SectionTitle icon={CalendarCheck} title="Heute" />
				<Card.Root class="tpl today-card planned tl-hero gap-3 pb-4">
					<Card.Content class="grid gap-3 px-4">
						<div class="tpl-head">
							<KindIcon kind={todayRoutine.kind} />
							<div class="grid gap-1">
								<p class="tl-eyebrow">Heute · {todayEntry.time}</p>
								<h3>{todayRoutine.name}</h3>
								<span class="meta"><Clock class="size-3.5" />ca. {estMin(r)} min</span>
							</div>
						</div>
						<ol class="flow">{#each r.blocks as b (b.id)}<li>{b.name}</li>{/each}</ol>
						<Button size="lg" class="primary h-14 w-full text-[17px]" disabled={!!live.s} aria-label="{todayRoutine.name} starten" onclick={() => start(todayRoutine)}>
							{#if !live.s}<Play class="size-5" />{/if}{live.s ? 'Andere Einheit läuft' : 'Starten'}
						</Button>
						<Button variant="outline" class="short h-11 w-full text-[15px]" disabled={!!live.s} onclick={() => (budgetFor = todayRoutine)}><Timer />Wenig Zeit?</Button>
					</Card.Content>
				</Card.Root>
			{/if}
			<TipCard tip={startTip} class="start-tip" />
			<SectionTitle icon={ListChecks} title={todayRoutine ? 'Weitere Routinen' : 'Training starten'} class={todayRoutine || startTip ? 'gap' : ''} />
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
							<button class="go" disabled={!!live.s} aria-label="{t.name} starten" onclick={() => start(t)}><Play aria-hidden="true" />Starten</button>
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
									<span class="sh">{s.rpe ? `Anstrengung ${s.rpe} · ` : ''}Schulter {s.shoulder}</span>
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
	.login button { min-height: 52px; font-size: 17px; }
	.err { color: var(--destructive-ink); margin: 0; font-size: 14px; }
	label { display: grid; gap: 4px; font-size: 15px; }
	.brand { font-size: 44px; color: var(--heading); }
	.sync { margin-top: 4px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
	.sync .mute:empty { display: none; }
	.days { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center; }
	.days li { display: grid; gap: 6px; justify-items: center; }
	.dl { font-size: 12px; font-weight: 600; color: var(--mute); }
	.dm { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; font: 600 14px var(--font-sans); border: 2px solid transparent; background: var(--soft); }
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
	.kpi b { font: 700 28px/1 var(--disp); font-variant-numeric: tabular-nums; }
	.kpi small { font: 500 12px var(--font-sans); color: var(--mute); }
	section { margin-top: 32px; }
	.tpl-head { display: flex; align-items: center; gap: 12px; }
	:global(.tl-section-head.gap) { margin-top: 28px; }
	.tpls { list-style: none; margin: 0; padding: 0; overflow: hidden; }
	.tpls li { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 8px 10px 8px 12px; }
	.tpls li + li { border-top: 1px solid var(--line); }
	.ttx { flex: 1; display: grid; min-width: 0; line-height: 1.25; }
	.ttx b { font-size: 16px; font-weight: 600; overflow-wrap: anywhere; }
	.ttx small { font-size: 13px; color: var(--mute); }
	.go { flex: none; gap: 6px; padding: 0 14px; min-height: 44px; }
	.go :global(svg) { width: 16px; height: 16px; }
	.budget { flex: none; width: 44px; padding: 0; margin-right: -4px; color: var(--mute); }
	.budget :global(svg) { width: 20px; height: 20px; }
	.adopted { margin: 10px 2px 0; }
	:global(.start-tip) { margin-top: 12px; }
	:global(.start-tip:first-child) { margin-top: 0; }
	:global(.tpl) h3 { margin: 0; font: var(--card-title-weight) 22px/1.05 var(--card-title-font); font-stretch: var(--card-title-stretch); text-transform: var(--card-title-case); color: var(--heading); overflow-wrap: break-word; }
	.meta { display: flex; align-items: center; gap: 4px; font-size: 14px; font-weight: 600; color: var(--mute); }
	.flow { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
	.flow li { font-size: 13px; font-weight: 500; padding: 3px 10px; border-radius: var(--chip-radius); background: var(--soft); color: var(--mute); }
	.recent { list-style: none; padding: 0; margin: 0; background: var(--card); border: var(--card-border-width) solid var(--line); border-radius: var(--card-radius); overflow: hidden; }
	.recent li a { display: flex; align-items: center; gap: 12px; padding: 12px 14px; font-size: 15px; color: var(--ink); text-decoration: none; min-height: 64px; }
	.recent li a:active { background: var(--soft); }
	.recent .txt { flex: 1; display: grid; gap: 1px; }
	.recent :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.recent li + li { border-top: 1px solid var(--line); }
	.recent .sh { color: var(--mute); font-size: 14px; }
	.quick { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: end; padding: 12px 14px; }
	.quick label { font-size: 13px; color: var(--mute); }
	.quick input { width: 100%; font-weight: 600; color: var(--ink); }
	.bodyrow { display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 10px 14px; color: var(--ink); text-decoration: none; font-size: 15px; }
	.bodyrow:active { background: var(--soft); }
	.bodyrow .txt { flex: 1; }
	.bodyrow :global(.ico) { width: 20px; height: 20px; color: var(--icon); flex: none; }
	.bodyrow :global(.okc) { width: 18px; height: 18px; color: var(--success-ink); flex: none; }
	.bodyrow :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
</style>
