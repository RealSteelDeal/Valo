<script>
	// Trainingslast im Zeitraum (Paket 3, 3.3): Wochenlast als Linie, „Ø 4 Wochen“ gestrichelt darüber, Werte als Tabelle.
	// Nur beschreibend: kein Quotient, kein Band, keine Bewertung hoher oder niedriger Wochen.
	import LineChart from './LineChart.svelte';
	import Disclosure from './Disclosure.svelte';
	import { fmtNum } from './chart.js';
	import { loadTrend } from './period.js';

	/** weeks: `weekSummary`-Wochen in zeitlicher Folge; from: Montag der ersten gezeigten Woche (die Wochen davor sind
	    Vorlauf für den Ø, sonst mittelte die erste Woche nur sich selbst); nowStart: Montag der laufenden Woche */
	let { weeks = [], from = null, nowStart, label = 'Trainingslast pro Woche' } = $props();
	const shown = $derived(weeks.filter((k) => (!from || k.start >= from) && (k.load || k.start < nowStart)));
	const trend = $derived(loadTrend(weeks, nowStart).filter((t) => !from || t.date >= from));
	const trendBy = $derived(new Map(trend.map((t) => [+t.date, t.value])));
	const rows = $derived([...shown].reverse());
</script>

{#if shown.some((k) => k.load)}
	<LineChart
		points={shown.map((k) => ({ date: k.start, week: k.week, value: k.load, pending: k.pending }))}
		trend={trend.length ? trend : null}
		trendDashed
		trendLabel="Ø 4 Wochen"
		{label}
		fmt={(v) => fmtNum(v, 0)}
		xLabel={(p) => `KW ${p.week}`}
	/>
	<p class="key" data-testid="load-key">
		<span class="ki"><span class="sw"></span>Woche</span>
		{#if trend.length}<span class="ki"><span class="sw avg"></span>Ø 4 Wochen</span>{:else}<span>Ø 4 Wochen erscheint ab 4 Wochen mit Anstrengung.</span>{/if}
	</p>
	<Disclosure summary="Werte als Tabelle">
		<table data-testid="load-table" aria-label={label}>
			<thead><tr><th scope="col">KW</th><th scope="col">Last</th><th scope="col">Ø 4 Wochen</th><th scope="col">Einheiten</th></tr></thead>
			<tbody>
				{#each rows as k (k.key)}
					<tr><td>{k.week}</td><td>{k.load ? fmtNum(k.load, 0) : '–'}</td><td>{trendBy.has(+k.start) ? fmtNum(trendBy.get(+k.start), 0) : '–'}</td><td>{k.rated}</td></tr>
				{/each}
			</tbody>
		</table>
		<p class="note">Einheiten: nur die mit Anstrengungsangabe.</p>
	</Disclosure>
{:else}
	<p class="note">Gib im Abschluss die Anstrengung an, dann erscheint hier der Verlauf.</p>
{/if}

<style>
	.key { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 6px 0 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.ki { display: inline-flex; align-items: center; gap: 6px; }
	.sw { width: 16px; height: 0; border-top: 2px solid var(--chart-1); }
	.sw.avg { border-top: 2px dashed var(--chart-trend); }
	table { width: 100%; border-collapse: collapse; font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
	th { text-align: left; font-weight: 600; color: var(--muted-foreground); font-size: var(--fs-sm); padding: 6px 6px 6px 0; border-bottom: 1px solid var(--border); }
	td { padding: 9px 6px 9px 0; border-bottom: 1px solid var(--border); }
	.note { margin: 8px 0 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
</style>
