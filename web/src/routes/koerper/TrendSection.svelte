<script>
	import { radioGroup } from '$lib/radioGroup.js';
	import LineChart from '$lib/LineChart.svelte';
	import Chip from '$lib/Chip.svelte';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Segment from '$lib/Segment.svelte';
	import { useBody } from './context.js';

	// „Entwicklung“: Verlauf eines Werts mit Wert-Auswahl und Zeitraum.
	const bd = useBody();
	const { RANGE_OPTS, fmt, signed } = bd;
	const range = $derived(bd.range);
	const rate = $derived(bd.rate);
	const metrics = $derived(bd.metrics);
	const shown = $derived(bd.shown);
	const m = $derived(bd.m);
	const chart = $derived(bd.chart);
</script>

<section>
	<SectionTitle icon={ChartLine} title="Entwicklung" />
	<div class="ctl">
		<!-- Wert-Auswahl erst ab zwei Werten (Einfach 3.4) -->
		{#if metrics.length > 1}
			<!-- Chips wählen genau einen Wert (Radio, Entscheidung „Körper“ 7. 12. 2026); eigene Messwerte hinter den Standardwerten -->
			<div class="mchips" role="radiogroup" use:radioGroup aria-label="Wert">
				{#each metrics as x (x.key)}<Chip checked={shown === x.key} onclick={() => (bd.metric = x.key)}>{x.label}</Chip>{/each}
			</div>
		{/if}
		<!-- Zeitraum nur, wenn er etwas ändert: ein Verlauf oder ältere Einträge außerhalb (Ebene 1 (6), Korrektur B2, B32) -->
		{#if chart.pts.length > 1 || chart.older}<Segment options={RANGE_OPTS} value={range} label="Zeitraum" size="sm" onchange={(v) => (bd.range = v)} />{/if}
	</div>
	{#if chart.pts.length > 1}
		<LineChart points={chart.pts} trend={chart.tr} trendLabel="Ø 7 Tage" goal={chart.goal} marks={chart.marks} reach={chart.reach} yMin={chart.yMin} label="{m.label} im Verlauf" unit={m.unit} fmt={(v) => fmt(v)} />
		{#if shown === 'kg'}
			<p class="mute small">Linie = Ø 7 Tage, Punkte = Einträge.{#if rate != null}{' '}Tempo der letzten 4 Wochen: <b>{signed(rate, 'kg')}/Woche</b>.{/if}</p>
		{/if}
	{:else}
		<p class="mute empty">{chart.older ? 'In diesem Zeitraum gibt es weniger als zwei Einträge – längeren Zeitraum wählen.' : (m.key === 'kg' ? 'Ab zwei Einträgen erscheint hier der Gewichtsverlauf.' : `Ab zwei Einträgen erscheint hier der Verlauf für ${m.label}.`)}</p>
	{/if}
</section>

<style>
	section { margin-top: var(--section-gap); }
	.small { font-size: var(--fs-sm); margin: 0; }
	.ctl { display: grid; gap: 10px; margin-bottom: 12px; }
	.mchips { display: flex; flex-wrap: wrap; gap: 6px; }

	.empty { margin: 8px 0 0; }
</style>
