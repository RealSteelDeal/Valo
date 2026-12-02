<script>
	import OkText from '$lib/OkText.svelte';
	import Check from '@lucide/svelte/icons/check';
	import { onMount } from 'svelte';
	import { goto, replaceState } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loadCatalog, cachedCatalog, planTemplates } from '$lib/data';
	import { readOutbox, onOutbox } from '$lib/outbox';
	import { loadStatsData, buildEntries, exerciseSeries, shoulderSeries, weekSummary, cardioSoll, toCsv, fmtDate, WHO_MINUTES, weekStart } from '$lib/stats';
	import { fmtNum } from '$lib/chart';
	import { sessionEnergy } from '$lib/energy';
	import { readProfile, profileValues, saveProfile } from '$lib/profile';
	import { cachedPhaseLog, onPhaseLog, phaseAt, syncPhaseLog } from '$lib/phase';
	import LineChart from '$lib/LineChart.svelte';
	import { bodyLog, logWeight, trend } from '$lib/body';
	import WeekChart from '$lib/WeekChart.svelte';

	const TABS = [['woche', 'Woche'], ['uebung', 'Übungen'], ['schulter', 'Schulter'], ['gewicht', 'Gewicht'], ['export', 'Export']];
	const METRICS = [['kg', 'Gewicht', 'kg'], ['reps', 'Wdh', 'Wdh'], ['volume', 'Volumen', 'kg']];

	let tab = $state('woche');
	let weights = $state(bodyLog.get());
	let newKg = $state('');
	let kgMsg = $state('');
	const wTrend = $derived(trend(weights));
	const kgFmt = (v) => `${String(v).replace('.', ',')} kg`;
	async function addWeight() {
		const kg = parseFloat(String(newKg).replace(',', '.'));
		if (!(kg >= 30 && kg <= 250)) { kgMsg = 'Bitte ein Gewicht zwischen 30 und 250 kg.'; return; }
		weights = logWeight(kg);
		newKg = '';
		kgMsg = 'Eingetragen';
		saveProfile({ ...readProfile(), weight_kg: String(kg) }).catch(() => {}); // Kalorien rechnen mit dem neuesten Gewicht
	}
	let exKey = $state('bp');
	let metric = $state('kg');
	let data = $state(null);
	let catalog = $state(cachedCatalog());
	let outbox = $state(readOutbox());
	let phaseLog = $state(cachedPhaseLog());

	const entries = $derived(data ? buildEntries(data, outbox, catalog) : []);
	const kraftTpl = $derived(planTemplates(catalog.templates).find((t) => t.kind === 'kraft' && t.phases?.length));
	const phaseKey = $derived(phaseAt(phaseLog, new Date()));
	const phase = $derived(kraftTpl?.phases.find((p) => p.key === phaseKey) || kraftTpl?.phases[0]);
	const weeks = $derived(weekSummary(entries, { soll: (start) => cardioSoll(catalog.templates, phaseAt(phaseLog, start)) }));
	const now = $derived(weeks[weeks.length - 1]);
	// Tabelle ab der Woche der ersten Einheit statt Zeilen voller Nullen.
	const firstWeek = $derived(entries.length ? weekStart(new Date(entries[0].started)) : null);
	const shownWeeks = $derived(firstWeek ? weeks.filter((k) => k.start >= firstWeek) : []);
	// Aktive kcal der laufenden Woche (Compendium-MET, Schofield-Grundumsatz); null ohne Körperprofil.
	const weekEnergy = $derived.by(() => {
		const profile = profileValues(readProfile());
		const end = new Date(now.start);
		end.setDate(end.getDate() + 7);
		const list = entries.filter((e) => { const d = new Date(e.started); return d >= now.start && d < end; }).map((e) => sessionEnergy({ kind: e.kind, duration_min: e.duration, cardio: e.cardio }, profile));
		if (list.some((x) => x === null)) return null;
		return list.reduce((a, x) => ({ active: a.active + x.active, low: a.low + x.low, high: a.high + x.high }), { active: 0, low: 0, high: 0 });
	});
	const kraftEx = $derived(catalog.exercises.filter((e) => e.kind === 'kraft'));
	const series = $derived(exerciseSeries(entries, exKey));
	const metricDef = $derived(METRICS.find((m) => m[0] === metric));
	const shoulder = $derived(shoulderSeries(entries));
	const pendingCount = $derived(entries.filter((e) => e.pending).length);
	const csvRows = $derived(entries.reduce((a, e) => a + e.sets.length + e.cardio.length, 0));

	function syncUrl() {
		const u = new URL(location.href);
		u.searchParams.set('tab', tab);
		if (tab === 'uebung') u.searchParams.set('u', exKey); else u.searchParams.delete('u');
		replaceState(u, {});
	}
	function setTab(t) { tab = t; syncUrl(); }

	async function load() {
		catalog = await loadCatalog();
		syncPhaseLog();
		data = await loadStatsData();
	}

	function download() {
		const blob = new Blob(['﻿' + toCsv(entries, catalog.exercises)], { type: 'text/csv;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `trainingslog-${new Date().toISOString().slice(0, 10)}.csv`;
		document.body.append(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 2000);
	}

	const fmtWhen = (iso) => new Date(iso).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
	const fmtDay = (d) => d.toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' });

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		const q = new URLSearchParams(location.search);
		if (TABS.some((t) => t[0] === q.get('tab'))) tab = q.get('tab');
		if (q.get('u')) exKey = q.get('u');
		load();
		const offPhase = onPhaseLog((log) => (phaseLog = log));
		const offOutbox = onOutbox((items) => { outbox = items; if (!items.length) load(); });
		const offBody = bodyLog.on((v) => (weights = v));
		bodyLog.sync();
		return () => { offPhase(); offOutbox(); offBody(); };
	});
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Sigma from '@lucide/svelte/icons/sigma';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Flame from '@lucide/svelte/icons/flame';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Scale from '@lucide/svelte/icons/scale';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Download from '@lucide/svelte/icons/download';
	import Play from '@lucide/svelte/icons/play';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
</script>

<main>
	<header>
		<h1>Auswertungen</h1>
	</header>

	<nav class="tabs" role="tablist" aria-label="Bereich">
		{#each TABS as [id, label] (id)}
			<button role="tab" id="tab-{id}" aria-selected={tab === id} aria-controls="panel" onclick={() => setTab(id)}>{label}</button>
		{/each}
	</nav>

	{#if !data}
		<p class="mute status">Daten werden geladen …</p>
	{:else}
		{#if data.offline || pendingCount}
			<p class="mute status">
				{#if data.offline}Offline · {data.at ? `Stand vom ${fmtWhen(data.at)}` : 'noch keine Daten geladen'}{/if}
				{#if data.offline && pendingCount} · {/if}
				{#if pendingCount}<span class="pend-note">{pendingCount} {pendingCount === 1 ? 'Einheit' : 'Einheiten'} noch nicht hochgeladen – bereits eingerechnet</span>{/if}
			</p>
		{/if}

		<div id="panel" role="tabpanel" aria-labelledby="tab-{tab}">
			{#if tab === 'woche'}
				<section class="card now">
					<h2>Diese Woche <span class="sub">KW {now.week}</span></h2>
					<div class="kpis">
						<div class="kpi">
							<span class="k"><Dumbbell aria-hidden="true" />Krafttage</span>
							<span class="v">{now.kraft}<small>{' / '}{now.kraftSoll}</small></span>
							<span class="dots" aria-hidden="true">{#each Array(Math.max(now.kraftSoll, now.kraft)) as _, i}<i class:on={i < now.kraft}></i>{/each}</span>
						</div>
						<div class="kpi">
							<span class="k"><HeartPulse aria-hidden="true" />Zone 2</span>
							<span class="v">{fmtNum(now.zone2, 0)}<small>{' / '}{now.soll} min</small></span>
							<span class="mute">Aufwärmen {fmtNum(now.warm, 0)} min</span>
						</div>
						<div class="kpi">
							<span class="k"><Sigma aria-hidden="true" />Summe</span>
							<span class="v">{fmtNum(now.total, 0)}<small>{' min'}</small></span>
							<span class="mute">WHO-Richtwert {WHO_MINUTES} min</span>
						</div>
						<div class="kpi">
							<span class="k"><Gauge aria-hidden="true" />Trainingslast</span>
							<span class="v">{now.load ? fmtNum(now.load, 0) : '–'}</span>
							<span class="mute">{now.rated ? `Ø Anstrengung ${fmtNum(now.rpeAvg)} × Minuten` : 'Anstrengung im Abschluss angeben'}</span>
						</div>
						<div class="kpi">
							<span class="k"><Flame aria-hidden="true" />Aktive kcal</span>
							{#if weekEnergy}
								<span class="v">{weekEnergy.active ? `≈ ${fmtNum(weekEnergy.active, 0)}` : '–'}</span>
								<span class="mute">{weekEnergy.active ? `Bereich ${fmtNum(weekEnergy.low, 0)}–${fmtNum(weekEnergy.high, 0)}` : 'noch kein Training'}</span>
							{:else}
								<span class="v">–</span>
								<a class="btn profbtn" href="/einstellungen">Profil ausfüllen</a>
							{/if}
						</div>
						<div class="kpi">
							<span class="k"><Sparkles aria-hidden="true" />Ausdauertag</span>
							<span class="v">{#if now.bonus}<Check class="yes" aria-label="erledigt" />{:else}–{/if}</span>
							<span class="mute">Bonus, nicht im Soll</span>
						</div>
					</div>
				</section>

				{#if !entries.length}
					<section class="card empty">
						<span class="eico" aria-hidden="true"><ChartColumn /></span>
						<h3>Noch keine Einheit</h3>
						<p class="mute">Nach deinem ersten Training siehst du hier Wochenziele, Ausdauer-Minuten, Trainingslast und den Verlauf pro Übung.</p>
						<a class="btn primary" href="/"><Play aria-hidden="true" />Training starten</a>
					</section>
				{:else}
				<section>
					<h3>Ausdauer-Minuten pro Woche</h3>
					<WeekChart {weeks} />
					<details class="info">
						<summary>Wie wird das Soll berechnet?</summary>
						<p class="mute small">
							Soll Zone 2 pro Woche: 2 × die Ausdauer-Minuten der Phase, die in der Woche galt (aktuell {phase?.label ?? '–'}: 2 × {phase?.cardio_min ?? 0} min).
							Ein Phasenwechsel gilt ab der Woche, in der du ihn in den Einstellungen wählst. WHO 150 bezieht sich auf die Summe aus Zone 2 und Aufwärmen.
						</p>
					</details>
				</section>

				{#if weeks.some((k) => k.load)}
					<section>
						<h3>Trainingslast pro Woche</h3>
						<LineChart
							points={weeks.map((k) => ({ date: k.start, value: k.load, pending: k.pending }))}
							label="Trainingslast der letzten {weeks.length} Wochen"
							fmt={(v) => fmtNum(v, 0)}
						/>
						<details class="info">
							<summary>Was ist Trainingslast?</summary>
							<p class="mute small">Anstrengung (1–10) × Dauer in Minuten, summiert pro Woche (Session-RPE nach Foster). Eine relative Zahl: nur mit deinen eigenen Wochen vergleichen. Einheiten ohne Angabe zählen nicht.</p>
						</details>
					</section>
				{/if}

				<section>
					<h3>Wochen im Detail</h3>
					<div class="tablewrap">
						<table>
							<thead><tr><th>KW</th><th>Kraft</th><th>Bonus</th><th>Zone 2</th><th>Aufw.</th><th>Summe</th><th>Last</th></tr></thead>
							<tbody>
								{#each [...shownWeeks].reverse() as k (k.key)}
									<tr class:pending={k.pending}>
										<td>{k.week}</td>
										<td>{k.kraft}/{k.kraftSoll}</td>
										<td>{#if k.bonus}<Check class="yes" aria-label="ja" />{:else}–{/if}</td>
										<td>{fmtNum(k.zone2, 0)}/{k.soll}</td>
										<td>{fmtNum(k.warm, 0)}</td>
										<td>{fmtNum(k.total, 0)}</td>
										<td>{k.load ? fmtNum(k.load, 0) : '–'}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
				{/if}
			{:else if tab === 'uebung'}
				<section class="ctl">
					<label class="field">Übung
						<select bind:value={exKey} onchange={syncUrl}>
							{#each kraftEx as e (e.key)}<option value={e.key}>{e.name}</option>{/each}
						</select>
					</label>
					<div class="seg" role="radiogroup" aria-label="Kennzahl">
						{#each METRICS as [id, label] (id)}
							<button role="radio" aria-checked={metric === id} aria-pressed={metric === id} onclick={() => (metric = id)}>{label}</button>
						{/each}
					</div>
				</section>
				{#if series.length}
					<section>
						<h3>{metric === 'kg' ? 'Schwerster Satz' : metric === 'reps' ? 'Ø Wiederholungen pro Satz' : 'Volumen (kg × Wdh)'}</h3>
						<LineChart
							points={series.map((p) => ({ date: p.date, value: p[metric], pending: p.pending }))}
							label="{kraftEx.find((e) => e.key === exKey)?.name}: {metricDef[1]} über {series.length} Einheiten"
							unit={metricDef[2]}
							fmt={(v) => fmtNum(v)}
						/>
						<div class="facts">
							<div><span class="k">Zuletzt</span><b>{fmtNum(series[series.length - 1][metric])} {metricDef[2]}</b></div>
							<div><span class="k">Bestwert</span><b>{fmtNum(Math.max(...series.map((p) => p[metric])))} {metricDef[2]}</b></div>
							<div><span class="k">Einheiten</span><b>{series.length}</b></div>
						</div>
					</section>
					<details>
						<summary>Werte als Tabelle</summary>
						<div class="tablewrap">
							<table>
								<thead><tr><th>Datum</th><th>Sätze</th><th>kg</th><th>Ø Wdh</th><th>Volumen</th></tr></thead>
								<tbody>
									{#each [...series].reverse() as p, i (i)}
										<tr class:pending={p.pending}><td>{fmtDay(p.date)}</td><td>{p.sets}</td><td>{fmtNum(p.kg)}</td><td>{fmtNum(p.reps)}</td><td>{fmtNum(p.volume, 0)}</td></tr>
									{/each}
								</tbody>
							</table>
						</div>
					</details>
				{:else}
					<p class="mute empty">Für diese Übung gibt es noch keine erfassten Sätze.</p>
				{/if}
			{:else if tab === 'gewicht'}
				<section class="card now">
					<h2>Körpergewicht</h2>
					<div class="kpis">
						<div class="kpi">
							<span class="k"><Scale aria-hidden="true" />Zuletzt</span>
							<span class="v">{weights.length ? kgFmt(weights.at(-1).kg) : '–'}</span>
							<span class="mute">{weights.length ? new Date(weights.at(-1).date).toLocaleDateString('de-AT') : 'noch kein Eintrag'}</span>
						</div>
						<div class="kpi">
							<span class="k"><TrendingUp aria-hidden="true" />Veränderung</span>
							<span class="v">{wTrend ? `${wTrend.diff > 0 ? '+' : ''}${kgFmt(wTrend.diff)}` : '–'}</span>
							<span class="mute">{wTrend ? `seit ${new Date(wTrend.from.date).toLocaleDateString('de-AT')}` : 'ab dem 2. Eintrag'}</span>
						</div>
					</div>
					<form class="wform" onsubmit={(e) => { e.preventDefault(); addWeight(); }}>
						<label>Heute (kg) <input inputmode="decimal" bind:value={newKg} placeholder={weights.length ? String(weights.at(-1).kg).replace('.', ',') : 'z. B. 88,5'} aria-label="Gewicht heute in kg" /></label>
						<button class="primary">Eintragen</button>
					</form>
					{#if kgMsg}<p class="mute" role="status"><OkText text={kgMsg} ok={kgMsg === 'Eingetragen'} /></p>{/if}
				</section>
				{#if weights.length > 1}
					<section>
						<h3>Verlauf</h3>
						<LineChart points={weights.map((w) => ({ date: new Date(w.date), value: w.kg }))} yMin={Math.floor(Math.min(...weights.map((w) => w.kg))) - 2} label="Körpergewicht" unit="kg" fmt={(v) => fmtNum(v, 1)} />
					</section>
				{/if}
				{#if weights.length}
					<section>
						<h3>Einträge</h3>
						<ul class="wlist">
							{#each [...weights].reverse().slice(0, 20) as w (w.date)}
								<li><span>{new Date(w.date).toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</span><b>{kgFmt(w.kg)}</b></li>
							{/each}
						</ul>
					</section>
				{/if}
				<p class="mute small">Ein Eintrag je Tag; ein neuer Wert am selben Tag ersetzt den alten. Das neueste Gewicht gilt auch für Grundumsatz und Kalorien.</p>
			{:else if tab === 'schulter'}
				{#if shoulder.length}
					<section>
						<h3>Schulterwert pro Einheit <span class="sub">0 = keine Beschwerden</span></h3>
						<LineChart
							points={shoulder}
							label="Schulterwert über {shoulder.length} Einheiten, Skala 0 bis 10"
							yMin={0}
							yMax={10}
						/>
						<div class="facts">
							<div><span class="k">Zuletzt</span><b>{shoulder[shoulder.length - 1].value}</b></div>
							<div><span class="k">Ø letzte 5</span><b>{fmtNum(shoulder.slice(-5).reduce((a, p) => a + p.value, 0) / Math.min(5, shoulder.length))}</b></div>
							<div><span class="k">Einheiten</span><b>{shoulder.length}</b></div>
						</div>
					</section>
					<details>
						<summary>Werte als Tabelle</summary>
						<div class="tablewrap">
							<table>
								<thead><tr><th>Datum</th><th>Einheit</th><th>Schulter</th></tr></thead>
								<tbody>
									{#each [...entries].reverse() as e (e.id)}
										<tr class:pending={e.pending}><td>{fmtDay(new Date(e.started))}</td><td class="nm">{e.name}</td><td>{e.shoulder}</td></tr>
									{/each}
								</tbody>
							</table>
						</div>
					</details>
				{:else}
					<p class="mute empty">Noch keine Einheit erfasst.</p>
				{/if}
			{:else}
				<section class="card export">
					<h2>CSV-Export</h2>
					<p>Alle Einheiten in einer Datei: eine Zeile pro Satz, Ausdauer- und Aufwärm-Eintrag, mit Datum und Einheit in jeder Zeile. Format für Excel: Semikolon und Dezimalkomma.</p>
					<p class="mute">{entries.length} {entries.length === 1 ? 'Einheit' : 'Einheiten'} · {csvRows} {csvRows === 1 ? 'Zeile' : 'Zeilen'}{#if entries.length}{' · '}{fmtDate(new Date(entries[0].started))} bis {fmtDate(new Date(entries[entries.length - 1].started))}{/if}</p>
					{#if pendingCount}<p class="mute">Noch nicht hochgeladene Einheiten sind enthalten und in der Spalte „Status“ markiert.</p>{/if}
					<button class="primary" disabled={!csvRows} onclick={download}><Download aria-hidden="true" />CSV herunterladen</button>
				</section>
			{/if}
		</div>
	{/if}
</main>

<style>
	header { display: flex; align-items: center; gap: 12px; }
	.back { width: 44px; height: 44px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--soft); color: var(--ink); text-decoration: none; font-size: 26px; line-height: 1; padding-bottom: 3px; }
	.tabs {
		position: sticky; top: env(safe-area-inset-top); z-index: 2; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px;
		margin: 16px 0 4px; padding: 4px; background: var(--soft); border-radius: 12px;
	}
	.tabs button { border: 0; background: transparent; padding: 0 2px; font-size: 14px; }
	.tabs button[aria-selected='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px rgb(0 0 0 / .15); }
	.status { margin: 10px 0 0; }
	.pend-note::before, tr.pending td:first-child::after { content: ''; display: inline-block; width: 7px; height: 7px; border: 1.5px solid currentColor; border-radius: 50%; vertical-align: 1px; }
	.pend-note::before { margin-right: 6px; }
	tr.pending td:first-child::after { margin-left: 5px; color: var(--mute); }
	:global(.yes) { width: 18px; height: 18px; color: var(--success); vertical-align: -3px; }
	section { margin-top: 20px; }
	h2 .sub, h3 .sub { font: 500 14px Inter, sans-serif; color: var(--mute); }
	h3 { font-size: 17px; margin: 0 0 10px; }
	.now h2 { font-size: 24px; }
	.kpis { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
	.kpi { display: grid; gap: 4px; align-content: start; padding: 10px 12px; border-radius: 12px; background: var(--soft); }
	.k { display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .05em; color: var(--mute); }
	.k :global(svg) { width: 14px; height: 14px; flex: none; }
	.eico { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; background: color-mix(in oklch, var(--acc) 16%, transparent); color: var(--acc); }
	.eico :global(svg) { width: 26px; height: 26px; }
	.export button, .empty .btn { gap: 8px; }
	.export button :global(svg), .empty .btn :global(svg) { width: 20px; height: 20px; }
	.v { font: 700 30px/1.1 var(--disp); }
	.v small { font: 500 15px Inter, sans-serif; color: var(--mute); }
	.kpi .mute { font-size: 13px; }
	.profbtn { margin-top: 4px; font-size: 14px; }
	.dots { display: flex; gap: 6px; margin-top: 2px; }
	.dots i { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--ink); }
	.dots i.on { background: var(--ink); }
	.small { font-size: 13px; margin: 8px 0 0; }
	.ctl { display: grid; gap: 12px; }
	.field { display: grid; gap: 4px; font-size: 14px; color: var(--mute); }
	.field select { width: 100%; color: var(--ink); }
	.seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 4px; background: var(--soft); border-radius: 12px; }
	.seg button { border: 0; background: transparent; }
	.seg button[aria-pressed='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px rgb(0 0 0 / .15); }
	.facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 14px; }
	.facts div { background: var(--soft); border: 0; border-radius: 12px; padding: 8px 10px; display: grid; }
	.facts b { font-size: 17px; }
	details { margin-top: 16px; }
	summary { min-height: 44px; display: flex; align-items: center; gap: 8px; cursor: pointer; font-weight: 600; list-style: none; }
	summary::-webkit-details-marker { display: none; }
	summary::before { content: '›'; font-size: 22px; line-height: 1; transition: transform .2s; }
	details[open] summary::before { transform: rotate(90deg); }
	.tablewrap { overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; font-size: 14px; font-variant-numeric: tabular-nums; }
	th { text-align: left; font-weight: 600; color: var(--mute); font-size: 13px; padding: 6px 6px 6px 0; border-bottom: 1px solid var(--line); }
	td { padding: 9px 6px 9px 0; border-bottom: 1px solid var(--line); white-space: nowrap; }
	td.nm { white-space: normal; overflow-wrap: anywhere; }
	.empty { margin-top: 24px; }
	.export { display: grid; gap: 10px; margin-top: 20px; }
	.export p { margin: 0; }
	.export button { font-size: 17px; }
	.empty { display: grid; gap: 10px; margin-top: 16px; }
	.empty h3 { margin: 0; }
	.empty p { margin: 0; }
	.info summary { min-height: 44px; display: flex; align-items: center; font-size: 14px; font-weight: 600; color: var(--sup); cursor: pointer; }
	.wform { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: end; margin-top: 12px; }
	.wform label { display: grid; gap: 4px; font-size: 13px; color: var(--mute); }
	.wform input { width: 100%; font-weight: 600; color: var(--ink); }
	.wform button { min-height: 44px; }
	.wlist { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--line); border-radius: 14px; }
	.wlist li { display: flex; justify-content: space-between; padding: 10px 14px; font-size: 15px; }
	.wlist li + li { border-top: 1px solid var(--line); }
</style>
