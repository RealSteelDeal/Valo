<script>
	import { serverDate } from '$lib/dates.js';
	import { fmtNum } from '$lib/chart';
	import { routineLabel } from '$lib/routineName.js';
	import StartEmpty from '$lib/StartEmpty.svelte';
	import { PERIODS, inPeriod, periodUseful } from '$lib/cardioStats';
	import Segment from '$lib/Segment.svelte';
	import LineChart from '$lib/LineChart.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import EmptyState from '$lib/EmptyState.svelte';
	import Activity from '@lucide/svelte/icons/activity';
	import { useHistory } from './context.js';

	// Reiter „Schulter“: Schulterwert je Einheit im gewählten Zeitraum (29. 12. 2026, wie bei Ausdauer); „Letztes Mal“ und
	// „Ø letzte 5“ gelten immer für die neuesten Einheiten.
	const hs = useHistory();
	const { fmtDay } = hs;
	const entries = $derived(hs.entries);
	const shoulder = $derived(hs.shoulder);
	const ranged = $derived(periodUseful(shoulder));
	let period = $state('');
	const shown = $derived(ranged ? inPeriod(shoulder, period) : shoulder);
	const rows = $derived(inPeriod(entries.map((e) => ({ e, date: serverDate(e.started) })), ranged ? period : '').reverse());
</script>

{#if shoulder.length}
	<section>
		<h3>Schulterwert je Einheit <span class="sub">0&nbsp;=&nbsp;keine, 10&nbsp;=&nbsp;stark</span></h3>
		{#if ranged}<Segment options={PERIODS.map(([key, label]) => ({ key, label }))} value={period} label="Zeitraum" size="sm" class="sh-range" onchange={(v) => (period = v)} />{/if}
		{#if shown.length}
		<LineChart
			points={shown}
			label="Schulterwert über {shown.length} {shown.length === 1 ? 'Einheit' : 'Einheiten'}, Skala 0 bis 10"
			yMin={0}
			yMax={10}
		/>
		{:else}
			<p class="mute">In diesem Zeitraum gibt es keinen Schulterwert.</p>
		{/if}
		<div class="facts">
			<div><span class="k">Letztes Mal</span><b>{shoulder[shoulder.length - 1].value}</b></div>
			<div><span class="k">Ø letzte 5</span><b>{fmtNum(shoulder.slice(-5).reduce((a, p) => a + p.value, 0) / Math.min(5, shoulder.length))}</b></div>
			<div><span class="k">Einheiten</span><b>{shown.length}</b></div>
		</div>
	</section>
	{#if rows.length}<Disclosure summary="Werte als Tabelle">
		<div class="tablewrap">
			<table>
				<thead><tr><th>Datum</th><th>Einheit</th><th>Schulter</th></tr></thead>
				<tbody>
					{#each rows as { e, date } (e.id)}
						<tr class:pending={e.pending}><td>{fmtDay(date)}</td><td class="nm">{routineLabel(e.name)}</td><td>{e.shoulder ?? 'nicht angegeben'}</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</Disclosure>{/if}
{:else if !entries.length}
	<StartEmpty icon={Activity} title="Noch keine Einheit" size="large" card text="Nach deiner ersten Einheit siehst du hier, wie sich dein Schulterwert entwickelt." class="vempty" data-empty="" />
{:else}
	<EmptyState icon={Activity} card text={'Noch kein Schulterwert. Du gibst ihn im Abschluss jeder Einheit an (0\u00a0=\u00a0keine, 10\u00a0=\u00a0stark).'} class="vempty" />
{/if}

<style>
	tr.pending td:first-child::after { content: ''; display: inline-block; width: 7px; height: 7px; border: 1.5px solid currentColor; border-radius: 50%; vertical-align: 1px; }
	tr.pending td:first-child::after { margin-left: 5px; color: var(--muted-foreground); }
	section { margin-top: var(--section-gap); }
	h3 .sub { font: 500 var(--fs-md) var(--font-sans); color: var(--muted-foreground); }
	h3 { font-size: var(--fs-xl); margin: 0 0 10px; }
	.k { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: var(--fs-xs); font-weight: 600; text-transform: uppercase; letter-spacing: .02em; color: var(--muted-foreground); }
	.k :global(svg) { width: 14px; height: 14px; flex: none; }
	:global(.sh-range) { margin: 0 0 12px; }
	.facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 14px; }
	.facts div { background: var(--muted); border: 0; border-radius: var(--radius-control); padding: 8px 10px; display: grid; }
	.facts b { font-size: var(--fs-xl); }
	.tablewrap { overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
	th { text-align: left; font-weight: 600; color: var(--muted-foreground); font-size: var(--fs-sm); padding: 6px 6px 6px 0; border-bottom: 1px solid var(--border); }
	td { padding: 9px 6px 9px 0; border-bottom: 1px solid var(--border); white-space: nowrap; }
	td.nm { white-space: normal; overflow-wrap: anywhere; }
</style>
