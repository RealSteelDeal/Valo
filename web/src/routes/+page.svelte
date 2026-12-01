<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loadCatalog, cachedCatalog, loadLastValues, resolveTemplate } from '$lib/data';
	import { readOutbox, onOutbox, flush } from '$lib/outbox';
	import { live, startSession } from '$lib/live.svelte.js';
	import { scheduleUploadCheck } from '$lib/push';
	import { loadSessionStats, summaryParts } from '$lib/metrics';
	import { sessionEnergy } from '$lib/energy';
	import { readProfile, profileValues } from '$lib/profile';
	const kcalOf = (s, st) => sessionEnergy({ kind: s.kind, duration_min: s.duration_min, cardio: st?.cardio || [] }, profileValues(readProfile()))?.active;
	import { cachedPhaseLog, onPhaseLog, phaseAt, syncPhaseLog, dayKey } from '$lib/phase';
	import { loadStatsData, buildEntries, weekSummary, cardioSoll, weekStart } from '$lib/stats';
	import { readNotify } from '$lib/notify';
	import { weekStreak } from '$lib/records';
	import { gymSupported, gymStatus, startPrompt, dismissPrompt } from '$lib/gym';

	let user = $state(pb.authStore.isValid ? pb.authStore.record : null);
	let email = $state('');
	let password = $state('');
	let error = $state('');
	let catalog = $state(cachedCatalog());
	let recent = $state([]);
	let recentStats = $state({});
	let outbox = $state(readOutbox());
	let online = $state(true);
	let phaseLog = $state(cachedPhaseLog());
	const phaseKey = $derived(phaseAt(phaseLog, new Date()));
	let statsData = $state(null);
	const today = new Date();
	const entries = $derived(statsData ? buildEntries(statsData, outbox, catalog) : []);
	const weeks = $derived(weekSummary(entries, { soll: (start) => cardioSoll(catalog.templates, phaseAt(phaseLog, start)), weeks: 26 }));
	const week = $derived(weeks.at(-1));
	const streak = $derived(weekStreak(weeks));
	const plan = $derived(readNotify(user?.notify).plan);
	const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
	const days = $derived.by(() => {
		const mon = weekStart(today);
		return DAYS.map((label, i) => {
			const d = new Date(mon);
			d.setDate(d.getDate() + i);
			const done = entries.filter((e) => dayKey(new Date(e.started)) === dayKey(d));
			const planned = plan.find((p) => p.day === d.getDay());
			return { label, date: d.getDate(), today: dayKey(d) === dayKey(today), kind: done.some((e) => e.kind === 'kraft') ? 'kraft' : done.length ? 'ausdauer' : '', planned: planned?.kind || '' };
		});
	});
	let gymHere = $state(null);
	async function checkGym() {
		const st = await gymStatus().catch(() => null);
		const enter = st && startPrompt(st.events, live.s);
		gymHere = enter ? { t: enter.t, name: st.gym?.name || 'Studio' } : null;
	}
	function notNow() {
		dismissPrompt(gymHere.t);
		gymHere = null;
	}
	const todayPlan = $derived(plan.find((p) => p.day === today.getDay())?.kind || '');
	const greeting = (() => { const h = today.getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'; })();
	const dateLabel = today.toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' });

	pb.authStore.onChange(() => (user = pb.authStore.isValid ? pb.authStore.record : null));

	async function load() {
		if (!pb.authStore.isValid) return;
		catalog = await loadCatalog();
		loadLastValues();
		try {
			recent = (await pb.collection('sessions').getList(1, 3, { sort: '-started' })).items;
			loadSessionStats(recent.map((x) => x.id)).then((st) => (recentStats = st));
		} catch { /* offline */ }
		flush();
		syncPhaseLog();
		statsData = await loadStatsData();
	}

	async function login(e) {
		e.preventDefault();
		error = '';
		try {
			await pb.collection('users').authWithPassword(email, password);
			password = '';
			await load();
		} catch {
			error = 'Anmeldung fehlgeschlagen. E-Mail und Passwort prüfen.';
		}
	}

	function start(t) {
		startSession(t.key, t.phases?.length ? phaseKey : '');
		scheduleUploadCheck(live.s.startedAt);
		goto('/einheit');
	}

	const fmtDate = (iso) => new Date(iso).toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' });

	onMount(() => {
		online = navigator.onLine;
		const on = () => { online = true; load(); };
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		const un = onOutbox((items) => { outbox = items; if (!items.length) load(); });
		const unPhase = onPhaseLog((log) => (phaseLog = log));
		load();
		const onVisible = () => document.visibilityState === 'visible' && gymSupported() && checkGym();
		if (gymSupported()) { checkGym(); document.addEventListener('visibilitychange', onVisible); }
		return () => {
			document.removeEventListener('visibilitychange', onVisible); removeEventListener('online', on); removeEventListener('offline', off); un(); unPhase(); };
	});
</script>

<main>
	{#if !user}
		<div class="login-wrap">
			<h1>Trainingslog</h1>
			<p class="mute">Melde dich an, um Einheiten zu erfassen.</p>
			<form class="card login" onsubmit={login}>
				<label>E-Mail <input type="email" bind:value={email} autocomplete="username" required /></label>
				<label>Passwort <input type="password" bind:value={password} autocomplete="current-password" required /></label>
				<button class="primary">Anmelden</button>
				{#if error}<p role="alert" class="err">{error}</p>{/if}
			</form>
		</div>
	{:else}
		<header class="top">
			<p class="date">{dateLabel}</p>
			<h1>{greeting}</h1>
			<p class="sync" class:off={!online} class:wait={outbox.length}>
				<i aria-hidden="true"></i>
				{online ? 'Online' : 'Offline – Einheiten werden später hochgeladen'}
				{#if outbox.length} · {outbox.length} {outbox.length === 1 ? 'Einheit wartet' : 'Einheiten warten'} auf Upload{/if}
				{#if outbox[0]?.error} · Fehler: {outbox[0].error}{/if}
			</p>
		</header>

		{#if gymHere && !live.s}
			{@const tpl = catalog.templates.find((t) => t.kind === (todayPlan || 'kraft')) || catalog.templates[0]}
			<section class="card gymhere" role="status">
				<p><b>Du bist im {gymHere.name}.</b> Einheit starten?</p>
				{#if tpl}<button class="primary" onclick={() => start(tpl)}>{tpl.name} starten</button>{/if}
				<button onclick={notNow}>Nicht jetzt</button>
			</section>
		{/if}

		{#if live.s}
			<a class="btn primary resume" href="/einheit"><span>{live.s.ended ? 'Einheit abschließen' : 'Laufende Einheit fortsetzen'}</span><span aria-hidden="true">›</span></a>
		{/if}

		<section class="card week" aria-labelledby="week-title">
			<div class="whead">
				<h2 id="week-title">Diese Woche</h2>
				{#if streak}<span class="streak" title="Wochen in Folge mit 2 Krafttagen">🔥 {streak} {streak === 1 ? 'Woche' : 'Wochen'} in Folge</span>{/if}
			</div>
			<ol class="days" aria-label="Trainingstage dieser Woche">
				{#each days as d (d.label)}
					<li class:today={d.today} data-kind={d.kind} data-planned={d.planned} aria-label="{d.label} {d.date}.{d.kind ? `: ${d.kind === 'kraft' ? 'Krafttag' : 'Ausdauer'} erledigt` : d.planned ? `: ${d.planned === 'kraft' ? 'Krafttag' : 'Ausdauertag'} geplant` : ''}">
						<span class="dl">{d.label}</span>
						<span class="dm" aria-hidden="true">{d.kind ? '✓' : d.date}</span>
					</li>
				{/each}
			</ol>
			{#if week}
				<div class="kpis">
					<div><span class="k">Krafttage</span><b>{week.kraft}<small>/{week.kraftSoll}</small></b></div>
					<div>
						<span class="k">Zone 2</span><b>{Math.round(week.zone2)}<small>/{week.soll} min</small></b>
						<span class="bar" aria-hidden="true"><span style="width:{week.soll ? Math.min(100, (week.zone2 / week.soll) * 100) : 0}%"></span></span>
					</div>
					<div><span class="k">Bonus</span><b>{week.bonus}<small> Ausdauertag</small></b></div>
				</div>
			{/if}
		</section>

		<section>
			<h2 class="sec">Training starten</h2>
			{#if !catalog.templates.length}
				<p class="mute">Vorlagen werden geladen …</p>
			{/if}
			{#each catalog.templates as t (t.id)}
				{@const r = resolveTemplate(t, phaseKey, catalog.exercises)}
				<div class="card tpl" class:planned={todayPlan === t.kind}>
					<div class="tpl-head">
						<h3>{t.name}</h3>
						<span class="dur">{r.totalMin} min</span>
					</div>
					{#if todayPlan === t.kind}<p class="badge">Heute geplant</p>{/if}
					<ol class="flow">{#each r.blocks as b (b.id)}<li>{b.name}</li>{/each}</ol>
					<button class="primary" disabled={!!live.s} onclick={() => start(t)}>{live.s ? 'Andere Einheit läuft' : 'Starten'}</button>
				</div>
			{/each}
		</section>

		<section>
			<h2 class="sec">Letzte Einheiten</h2>
			{#if recent.length}
				<ul class="recent">
					{#each recent as s (s.id)}
						<li>
							<a href="/einheiten/bearbeiten?id={encodeURIComponent(s.id)}" aria-label="Einheit vom {fmtDate(s.started)} bearbeiten">
								<b>{fmtDate(s.started)}</b>
								<span>{[s.kind === 'kraft' ? 'Kraft' : 'Ausdauer', `${s.duration_min} min`, ...summaryParts({ kind: s.kind, sets: recentStats[s.id]?.sets ?? 0, setsPlanned: s.sets_planned, zone2: recentStats[s.id]?.zone2, kcal: recentStats[s.id] && kcalOf(s, recentStats[s.id]) })].join(' · ')}</span>
								<span class="sh">{s.rpe ? `Anstrengung ${s.rpe} · ` : ''}Schulter {s.shoulder}</span>
								<span class="chev" aria-hidden="true">›</span>
							</a>
						</li>
					{/each}
				</ul>
				<a class="btn all" href="/einheiten/">Alle Einheiten</a>
			{:else}
				<p class="mute">Noch keine Einheit hochgeladen.</p>
			{/if}
		</section>

	{/if}
</main>

<style>
	.login-wrap { min-height: 70dvh; display: grid; align-content: center; gap: 8px; max-width: 420px; margin: 0 auto; }
	.login { display: grid; gap: 14px; margin-top: 12px; }
	.login input { width: 100%; }
	.login button { min-height: 52px; font-size: 17px; }
	.err { color: light-dark(#b42318, #ff8a7a); margin: 0; font-size: 14px; }
	label { display: grid; gap: 4px; font-size: 15px; }
	.top h1 { font-size: 40px; }
	.gymhere { margin-top: 18px; display: grid; gap: 8px; border-color: var(--acc); }
	.gymhere p { margin: 0; }
	.gymhere button { min-height: 52px; }
	.date { margin: 0; font-size: 14px; font-weight: 600; color: var(--mute); }
	.week { margin-top: 20px; display: grid; gap: 14px; }
	.whead { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; flex-wrap: wrap; }
	.whead h2 { font-size: 24px; }
	.streak { font-size: 14px; font-weight: 600; color: var(--acc); }
	.days { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center; }
	.days li { display: grid; gap: 4px; justify-items: center; }
	.dl { font-size: 12px; font-weight: 600; color: var(--mute); }
	.dm { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; font: 600 14px Inter, sans-serif; border: 2px solid transparent; }
	.days li[data-planned='kraft'] .dm, .days li[data-planned='ausdauer'] .dm { border-color: var(--line); border-style: dashed; }
	.days li.today .dm { border: 2px solid var(--ink); }
	.days li[data-kind='kraft'] .dm { background: var(--acc); color: #fff; border-color: var(--acc); }
	.days li[data-kind='ausdauer'] .dm { background: var(--c-z2); color: #fff; border-color: var(--c-z2); }
	.kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
	.kpis > div { display: grid; gap: 2px; align-content: start; }
	.kpis .k { font-size: 12px; font-weight: 600; color: var(--mute); text-transform: uppercase; letter-spacing: .05em; }
	.kpis b { font: 700 26px/1 var(--disp); font-variant-numeric: tabular-nums; }
	.kpis small { font: 500 13px Inter, sans-serif; color: var(--mute); }
	.bar { display: block; height: 6px; border-radius: 3px; background: var(--soft); overflow: hidden; margin-top: 4px; }
	.bar span { display: block; height: 100%; background: var(--c-z2); }
	.tpl.planned { border-color: var(--acc); }
	.badge { margin: -4px 0 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--acc); }
	.sync { margin: 6px 0 0; font-size: 14px; color: var(--mute); display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
	.sync i { width: 8px; height: 8px; border-radius: 50%; background: #2f9e8f; margin-right: 4px; }
	.sync.off i { background: var(--mute); }
	.sync.wait i { background: #f4a259; }
	section { margin-top: 26px; }
	.sec { font: 600 13px Inter, sans-serif; text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 0 0 8px; }
	.resume { width: 100%; margin-top: 18px; min-height: 56px; font-size: 17px; justify-content: space-between; padding: 0 18px; }
	.resume span:last-child { font-size: 26px; }
	.tpl { display: grid; gap: 10px; margin-top: 10px; }
	.tpl-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
	.tpl h3 { margin: 0; font: 700 24px/1.1 var(--disp); }
	.dur { font-weight: 600; color: var(--mute); white-space: nowrap; }
	.flow { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 6px; font-size: 14px; color: var(--mute); }
	.flow li + li::before { content: '→ '; }
	.tpl button { min-height: 52px; font-size: 17px; }
	.tpl button:disabled { background: var(--soft); color: var(--mute); opacity: 1; }
	.recent { list-style: none; padding: 0; margin: 0; background: var(--card); border: 1px solid var(--line); border-radius: 14px; }
	.recent li a { display: grid; grid-template-columns: auto 1fr 16px; gap: 2px 12px; padding: 12px 14px; font-size: 15px; color: var(--ink); text-decoration: none; min-height: 56px; }
	.recent li a:active { background: var(--soft); }
	.recent .chev { grid-column: 3; grid-row: 1 / 3; align-self: center; font-size: 22px; color: var(--mute); }
	.all { width: 100%; margin-top: 10px; }
	.recent li + li { border-top: 1px solid var(--line); }
	.recent li span:nth-child(2) { color: var(--ink); }
	.recent .sh { grid-column: 2; color: var(--mute); font-size: 14px; }
</style>
