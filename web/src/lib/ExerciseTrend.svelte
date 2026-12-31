<!--
	Reiter „Verlauf“ der Übungsseite (Variante A, 18. 12. 2026; vorher Tab „Übung“ im Verlauf): Kennzahl wählen,
	Linie über die Einheiten im gewählten Zeitraum (29. 12. 2026, wie bei Ausdauer), Letztes Mal · Bestwert (beide über
	die ganze Zeit) · Einheiten und „Werte als Tabelle“. Bei Kurzhanteln zählt das
	Volumen beide Hanteln (L-E06), einmal je Gerät der Hinweis darauf. Ohne Arbeitssatz nichts (die Seite zeigt den Leerzustand).
-->
<script>
	import { exerciseSeries } from './stats.js';
	import { trackingOf } from './exercises.js';
	import { loadRefOf, volumeFactor, VOLUME_WHY } from './loadRef.js';
	import { fmtNum, focusMin } from './chart.js';
	import { metricsOf, bestValue } from './exerciseStats.js';
	import { PERIODS, inPeriod, periodUseful } from './cardioStats.js';
	import LineChart from './LineChart.svelte';
	import Segment from './Segment.svelte';
	import Disclosure from './Disclosure.svelte';
	import InfoButton from './InfoButton.svelte';
	import Message from './Message.svelte';

	let { ex, entries = [] } = $props();

	const VOL_NOTE_KEY = 'tl-vol-dumbbell';
	const tracking = $derived(trackingOf(ex));
	const dumbbell = $derived(loadRefOf(ex) === 'per_dumbbell');
	const series = $derived(exerciseSeries(entries, ex.key, tracking, volumeFactor(dumbbell ? 'per_dumbbell' : '')));
	const metrics = $derived(metricsOf(tracking));
	const ranged = $derived(periodUseful(series));
	let period = $state('');
	const shown = $derived(ranged ? inPeriod(series, period) : series);
	let pick = $state({ ex: '', key: '' });
	const def = $derived((pick.ex === ex.key && metrics.find((m) => m[0] === pick.key)) || metrics[0]);
	const fmtDay = (d) => d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });
	let volHelp = $state(false);
	let volNote = $state(false);
	$effect(() => {
		if (!dumbbell || !series.length || volNote) return;
		try {
			if (localStorage.getItem(VOL_NOTE_KEY)) return;
			localStorage.setItem(VOL_NOTE_KEY, '1');
		} catch { return; }
		volNote = true;
	});
</script>

{#if series.length}
	<Segment options={metrics.map(([key, label]) => ({ key, label }))} value={def[0]} label="Kennzahl" size="sm" onchange={(v) => (pick = { ex: ex.key, key: v })} />
	<section class="trend">
		{#if def[0] === 'volume' && dumbbell}
			<div class="sthelp"><h3>{def[3]}</h3><InfoButton small kind="info" title="So wird das Volumen gerechnet" controls="vol-help" bind:open={volHelp} /></div>
			{#if volHelp}<p class="tl-bubble" id="vol-help"><b class="tl-bubble-title">So wird das Volumen gerechnet</b>{VOLUME_WHY}</p>{/if}
			{#if volNote}<Message kind="info" text="Volumen zählt jetzt beide Hanteln." />{/if}
		{:else}
			<h3>{def[3]}</h3>
		{/if}
		{#if ranged}<Segment options={PERIODS.map(([key, label]) => ({ key, label }))} value={period} label="Zeitraum" size="sm" class="range" onchange={(v) => (period = v)} />{/if}
		{#if shown.length}
		<LineChart
			points={shown.map((p) => ({ date: p.date, value: p[def[0]], pending: p.pending }))}
			label="{ex.name}: {def[1]} über {shown.length} {shown.length === 1 ? 'Einheit' : 'Einheiten'}"
			unit={def[2]}
			yMin={focusMin(shown.map((p) => p[def[0]]))}
			fmt={(v) => fmtNum(v)}
		/>
		{:else}
			<p class="mute">In diesem Zeitraum gibt es keine Einheit mit dieser Übung.</p>
		{/if}
		<div class="facts">
			<div><span class="k">Letztes Mal</span><b>{fmtNum(series[series.length - 1][def[0]])} {def[2]}</b></div>
			<div><span class="k">Bestwert</span><b>{fmtNum(bestValue(series, def[0], tracking))} {def[2]}</b></div>
			<div><span class="k">Einheiten</span><b>{shown.length}</b></div>
		</div>
	</section>
	{#if shown.length}<Disclosure summary="Werte als Tabelle">
		<div class="tablewrap">
			<table>
				{#if tracking === 'time'}
					<thead><tr><th>Datum</th><th>Sätze</th><th>Längste (s)</th><th>kg</th></tr></thead>
					<tbody>
						{#each [...shown].reverse() as p, i (i)}
							<tr class:pending={p.pending}><td>{fmtDay(p.date)}</td><td>{p.sets}</td><td>{fmtNum(p.seconds, 0)}</td><td>{fmtNum(p.kg)}</td></tr>
						{/each}
					</tbody>
				{:else}
					<thead><tr><th>Datum</th><th>Sätze</th><th>kg</th><th>Ø Wdh</th><th>Volumen</th></tr></thead>
					<tbody>
						{#each [...shown].reverse() as p, i (i)}
							<tr class:pending={p.pending}><td>{fmtDay(p.date)}</td><td>{p.sets}</td><td>{fmtNum(p.kg)}</td><td>{fmtNum(p.reps)}</td><td>{fmtNum(p.volume, 0)}</td></tr>
						{/each}
					</tbody>
				{/if}
			</table>
		</div>
	</Disclosure>{/if}
{/if}

<style>
	.trend { margin-top: 12px; }
	h3 { margin: 0 0 8px; font-size: var(--fs-lg); }
	.sthelp { display: flex; align-items: center; gap: 4px; }
	.sthelp h3 { margin: 0; }
	.trend :global(.range) { margin: 0 0 12px; }
	.facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 14px; }
	.facts div { background: var(--muted); border-radius: var(--radius-control); padding: 8px 10px; display: grid; }
	.facts b { font-size: var(--fs-xl); }
	.trend + :global(details.disclosure) { margin-top: 16px; }
	tr.pending td:first-child::after { content: ''; display: inline-block; width: 7px; height: 7px; margin-left: 6px; border: 1.5px solid currentColor; border-radius: 50%; vertical-align: 1px; }
</style>
