<script>
	// Wochen als Tabelle (Verlauf: „Wochen im Detail“, Zeitraum Monat): neueste zuerst, Soll pro Woche hinter dem Wert.
	import { fmtNum } from './chart.js';
	let { weeks = [] } = $props();
</script>

<div class="tablewrap">
	<table class="weeks">
		<thead><tr><th>KW</th><th>Kraft</th><th>Ausdauer</th><th>Last</th></tr></thead>
		<tbody>
			{#each [...weeks].reverse() as k (k.key)}
				<tr class:pending={k.pending}>
					<td>{k.week}</td>
					<td>{k.kraft}{k.kraftSoll ? `/${k.kraftSoll}` : ''}</td>
					<td>{fmtNum(k.zone2, 0)}{k.soll ? `/${k.soll}` : ''}{#if k.extra}<small class="outs">davon {fmtNum(k.extra, 0)} zügig ×2</small>{/if}{#if k.outside}<small class="outs">davon {fmtNum(k.outside, 0)} sonstige</small>{/if}</td>
					<td>{k.load ? fmtNum(k.load, 0) : '–'}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.tablewrap { overflow-x: auto; margin: 0 -14px; padding: 0 8px; }
	table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
	th { text-align: left; font-weight: 600; color: var(--muted-foreground); font-size: var(--fs-xs); padding: 6px 4px 6px 0; border-bottom: 1px solid var(--border); }
	td { padding: 9px 4px 9px 0; border-bottom: 1px solid var(--border); white-space: nowrap; font-size: var(--fs-sm); vertical-align: top; }
	tr.pending td:first-child::after { content: ''; display: inline-block; width: 7px; height: 7px; border: 1.5px solid currentColor; border-radius: 50%; vertical-align: 1px; margin-left: 5px; color: var(--muted-foreground); }
	.outs { display: block; font-size: var(--fs-xs); line-height: 1.2; color: var(--muted-foreground); white-space: normal; }
</style>
