<script>
	import { radioGroup } from '$lib/radioGroup.js';
	import { fmtNum, focusMin } from '$lib/chart';
	import StartEmpty from '$lib/StartEmpty.svelte';
	import LineChart from '$lib/LineChart.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import { metricText, metricLabel, metricTitle, METRICS as CARDIO_METRICS, PERIODS, periodLabel } from '$lib/cardioStats';
	import { detailsText } from '$lib/cardio';
	import { journeyWhy, goalWhy } from '$lib/cardioJourney';
	import InfoButton from '$lib/InfoButton.svelte';
	import ActivityIcon from '$lib/ActivityIcon.svelte';
	import Chip from '$lib/Chip.svelte';
	import EmptyState from '$lib/EmptyState.svelte';
	import KpiRow from '$lib/KpiRow.svelte';
	import Trophy from '@lucide/svelte/icons/trophy';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Segment from '$lib/Segment.svelte';
	import { useHistory } from './context.js';

	// Reiter „Ausdauer“: Gerät und Teil, von Anfang bis heute, Diagramm, Bestwerte, Tabelle.
	const hs = useHistory();
	const { fmtDay, fmtShort, journeyKpis, syncUrl } = hs;
	const entries = $derived(hs.entries);
	const bestHelp = $derived(hs.bestHelp);
	const cPeriod = $derived(hs.cPeriod);
	const cTabs = $derived(hs.cTabs);
	const cDevice = $derived(hs.cDevice);
	const cBoth = $derived(hs.cBoth);
	const cRole = $derived(hs.cRole);
	const cWarmLabel = $derived(hs.cWarmLabel);
	const cShortMax = $derived(hs.cShortMax);
	const cMetrics = $derived(hs.cMetrics);
	const cKey = $derived(hs.cKey);
	const cSeries = $derived(hs.cSeries);
	const cTotals = $derived(hs.cTotals);
	const cBests = $derived(hs.cBests);
	const cTrend = $derived(hs.cTrend);
	const cNoValues = $derived(hs.cNoValues);
	const cRows = $derived(hs.cRows);
	const cJourney = $derived(hs.cJourney);
	const jOpen = $derived(hs.jOpen);
</script>

{#if cTabs.length}
	<section class="ctl">
		<div class="cchips" role="radiogroup" use:radioGroup aria-label="Gerät">
			{#each cTabs as t (t.key)}<Chip checked={cDevice === t.key} onclick={() => { hs.cDev = t.key; hs.cRolePick = 'main'; syncUrl(); }}><ActivityIcon key={t.key} />{t.label}</Chip>{/each}
		</div>
		{#if cBoth}<Segment options={[{ key: 'main', label: 'Hauptteil' }, { key: 'warm', label: cWarmLabel }]} value={cRole} label="Teil" size="sm" class="crole" onchange={(v) => (hs.cRolePick = v)} />{/if}
	</section>
	{#if cRole === 'warm'}<p class="mute cnote" data-testid="cardio-warm">{cWarmLabel} zählt nicht für Bestwerte und Ziele.</p>{/if}
	{#if cShortMax && !cBests.length}<p class="mute cnote" data-testid="cardio-short">Bestwerte ab 10&nbsp;min · deine Ausdauer-Teile dauern {fmtNum(cShortMax, 0)}&nbsp;min</p>{/if}
	{#if cNoValues}<p class="mute cnote" data-testid="cardio-novalues">Noch keine Werte zu diesem Gerät. Trag in der Einheit auf der Timer-Karte oder im Abschluss z.&nbsp;B. Watt, {metricLabel('level', cDevice)}, Tempo oder Strecke ein – dann stehen hier Verlauf und Bestwerte.</p>{/if}
	{#if cJourney}
		<section class="cjourney" data-testid="cardio-journey">
			<h3>Von Anfang bis heute <span class="sub">seit {fmtDay(cJourney.first)} · {cJourney.count}&nbsp;{cJourney.count === 1 ? 'Teil' : 'Teile'}</span></h3>
			{#each cJourney.rows as r (r.key)}
				<div class="jrow" data-metric={r.key} data-estimated={r.start.estimated ? '' : undefined}>
					<div class="jhead">
						<span class="tl-group-label">{r.label}</span>
						<InfoButton small label="Warum: {r.label} {r.start.estimated ? 'geschätzt' : 'Ziel'}" controls="jw-{r.key}" bind:open={jOpen[r.key]} />
					</div>
					{#if jOpen[r.key]}
						<div class="tl-bubble jb" id="jw-{r.key}">
							{#each journeyWhy(r, fmtShort) as line, i (i)}<p>{line}</p>{/each}
							<p><b>Ziel:</b> {goalWhy(r)}</p>
						</div>
					{/if}
					<KpiRow items={journeyKpis(r)} class="jkpis" />
				</div>
			{/each}
			{#if cJourney.minutes.start !== cJourney.minutes.today}
				<p class="mute jmin">Dauer: {fmtNum(cJourney.minutes.start, 0)}&nbsp;min beim ersten Mal, zuletzt {fmtNum(cJourney.minutes.today, 0)}&nbsp;min.</p>
			{/if}
			{#if cJourney.estimated}<p class="mute jmin" data-testid="journey-note">„Geschätzt“ ist zurückgerechnet, nicht gemessen, und zählt nicht zu Bestwerten.</p>{/if}
		</section>
	{/if}
	{#if cSeries.length}
		<section data-testid="cardio-chart">
			<h3>{metricTitle(cKey, cDevice)}</h3>
			<LineChart
				points={cSeries.map((p) => ({ date: p.date, value: p.value, pending: p.pending }))}
				label="{cTabs.find((t) => t.key === cDevice)?.label}: {metricLabel(cKey, cDevice)} über {cSeries.length} Teile"
				unit={CARDIO_METRICS[cKey].unit}
				yMin={focusMin(cSeries.map((p) => p.value))}
				fmt={(v) => (CARDIO_METRICS[cKey].fmt ? CARDIO_METRICS[cKey].fmt(v) : fmtNum(v, CARDIO_METRICS[cKey].digits ?? 1))}
			/>
			<div class="facts">
				<!-- „Letztes Mal“ nur, wenn „Von Anfang bis heute“ ihn nicht schon zeigt (V10) -->
				{#if !cJourney?.rows.some((r) => r.key === cKey)}<div><span class="k">Letztes Mal</span><b>{metricText(cKey, cSeries[cSeries.length - 1].value, cDevice)}</b></div>{/if}
				<div><span class="k">{periodLabel(cPeriod)}</span><b>{fmtNum(cTotals.minutes, 0)}&nbsp;min</b></div>
				<div><span class="k">{cTotals.distance ? 'Strecke' : 'Teile'}</span><b>{#if cTotals.distance}{fmtNum(cTotals.distance, 1)}&nbsp;km{:else}{cTotals.count}{/if}</b></div>
			</div>
		</section>
	{:else}
		<p class="mute cnote">In diesem Zeitraum gibt es keine Ausdauer-Teile mit diesem Gerät.</p>
	{/if}
	<!-- Diagramm zuerst, Wert und Zeitraum darunter (Lukas 31. 12. 2026; vorher direkt darüber, V10) -->
	<div class="cctl">
		{#if cMetrics.length > 1}
			<div class="cchips" role="radiogroup" use:radioGroup aria-label="Wert">
				{#each cMetrics as k (k)}<Chip checked={cKey === k} onclick={() => (hs.cMetric = k)}>{metricLabel(k, cDevice)}</Chip>{/each}
			</div>
		{/if}
		<Segment options={PERIODS.map(([key, label]) => ({ key, label }))} value={cPeriod} label="Zeitraum" size="sm" onchange={(v) => (hs.cPeriod = v)} />
	</div>
	{#if cTrend}<p class="ctrend" data-testid="cardio-pulse"><HeartPulse aria-hidden="true" /><span>{cTrend}</span></p>{/if}
	{#if cBests.length}
		<section class="cbest" data-testid="cardio-bests">
			<div class="sthelp"><SectionTitle icon={Trophy} level={3} title="Bestwerte" /><InfoButton small kind="info" title="Wie zählen Bestwerte?" controls="best-help" bind:open={() => bestHelp, (v) => (hs.bestHelp = v)} /></div>
			{#if bestHelp}<p class="tl-bubble" id="best-help"><b class="tl-bubble-title">Wie zählen Bestwerte?</b>Bester Teil je Wert über die ganze Zeit. Watt, Tempo, {metricLabel('level', cDevice)} und Schritte pro Minute zählen ab 10&nbsp;min.</p>{/if}
			<div class="tablewrap">
				<table class="reps">
					<thead><tr><th>Wert</th><th>Bestwert</th><th>Datum</th></tr></thead>
					<tbody>
						{#each cBests as b (b.key)}
							<tr><td><Trophy class="cup" aria-hidden="true" />{b.label}</td><td>{b.text}</td><td>{fmtDay(b.date)}</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
	{#if cRows.length}
		<Disclosure summary="Werte als Tabelle">
			<div class="tablewrap">
				<table>
					<thead><tr><th>Datum</th><th>min</th><th>Werte</th><th>Ø&nbsp;Puls</th></tr></thead>
					<tbody>
						{#each cRows as p, i (i)}
							<tr class:pending={p.pending}><td>{fmtDay(p.date)}</td><td>{fmtNum(p.minutes, 0)}</td><td class="nm">{detailsText(p.device, p)}</td><td>{p.avg_hr || ''}</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Disclosure>
	{/if}
{:else if !entries.length}
	<StartEmpty icon={HeartPulse} title="Noch keine Einheit" size="large" card text="Nach deiner ersten Einheit siehst du hier, wie sich deine Ausdauer entwickelt." class="vempty" data-empty="" />
{:else if !entries.some((e) => e.cardio?.length)}
	<StartEmpty icon={HeartPulse} title="Noch keine Ausdauer" size="large" card text="Nach deinem ersten Ausdauer-Teil siehst du hier, wie sich deine Ausdauer entwickelt." class="vempty" data-empty="" />
{:else}
	<EmptyState icon={HeartPulse} card text="Noch keine Ausdauer-Werte. Trag Watt, Tempo oder Strecke in der Einheit am Timer oder im Abschluss ein." class="vempty" />
{/if}

<style>
	tr.pending td:first-child::after { content: ''; display: inline-block; width: 7px; height: 7px; border: 1.5px solid currentColor; border-radius: 50%; vertical-align: 1px; }
	tr.pending td:first-child::after { margin-left: 5px; color: var(--muted-foreground); }
	section { margin-top: var(--section-gap); }
	h3 .sub { font: 500 var(--fs-md) var(--font-sans); color: var(--muted-foreground); }
	.sthelp { display: flex; align-items: center; gap: 4px; }
	.ctl :global(.crole) { margin-top: 8px; }
	h3 { font-size: var(--fs-xl); margin: 0 0 10px; }
	.k { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: var(--fs-xs); font-weight: 600; text-transform: uppercase; letter-spacing: .02em; color: var(--muted-foreground); }
	.k :global(svg) { width: 14px; height: 14px; flex: none; }
	.ctl { display: grid; gap: 12px; }
	.cctl { display: grid; gap: 10px; margin-top: var(--section-gap, 20px); }
	.cchips { display: flex; flex-wrap: wrap; gap: 8px; }
	.cbest :global(.cup) { vertical-align: -3px; margin-right: 6px; }
	.cchips :global(.act-ico) { width: 18px; height: 18px; margin-right: 6px; flex: none; }
	.cnote { margin: 12px 0 0; font-size: var(--fs-md); line-height: 1.45; }
	.jrow { margin-top: 10px; }
	.jhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; }
	.jb { margin: 0 0 8px; }
	.jb p { margin: 0 0 6px; font-size: var(--fs-md); line-height: 1.45; }
	.jb p:last-child { margin-bottom: 0; }
	.jmin { margin: 8px 0 0; font-size: var(--fs-sm); line-height: 1.45; }
	/* lange Einheiten („Schritte/min“) brechen unter die Zahl um, statt aus der Zelle zu laufen */
	.cjourney :global(.jkpis .tl-kpi-value) { white-space: normal; }
	.cjourney :global(.jkpis .tl-kpi-value small) { display: inline-block; font-size: var(--fs-xs); }
	.ctrend { display: flex; gap: 8px; align-items: flex-start; margin: 14px 0 0; font-size: var(--fs-md); line-height: 1.45; color: var(--foreground); }
	.ctrend :global(svg) { width: 18px; height: 18px; flex: none; margin-top: 2px; color: var(--info-ink); }
	.facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 14px; }
	.facts div { background: var(--muted); border: 0; border-radius: var(--radius-control); padding: 8px 10px; display: grid; }
	.facts b { font-size: var(--fs-xl); }
	.tablewrap { overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
	th { text-align: left; font-weight: 600; color: var(--muted-foreground); font-size: var(--fs-sm); padding: 6px 6px 6px 0; border-bottom: 1px solid var(--border); }
	td { padding: 9px 6px 9px 0; border-bottom: 1px solid var(--border); white-space: nowrap; }
	td.nm { white-space: normal; overflow-wrap: anywhere; }
	.reps :global(.cup) { width: 18px; height: 18px; flex: none; color: var(--record-ink); }
</style>
