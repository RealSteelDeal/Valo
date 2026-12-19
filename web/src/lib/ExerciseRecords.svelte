<!--
	Reiter „Bestwerte“ der Übungsseite (Variante A, 18. 12. 2026): Kacheln je Erfassungsart (bestTiles) und bei
	Gewicht bzw. Gegengewicht „Meiste Wdh je Gewicht“ (repRecords, vorher im Tab „Übung“ des Verlaufs) mit Pokal beim
	jüngsten nicht übertroffenen Wert; höchstens 10 Zeilen sichtbar, der Rest aufklappbar.
-->
<script>
	import { exerciseSeries, fmtDate } from './stats.js';
	import { trackingOf } from './exercises.js';
	import { loadRefOf, volumeFactor } from './loadRef.js';
	import { repRecords } from './records.js';
	import { fmtNum } from './chart.js';
	import { bestTiles } from './exerciseStats.js';
	import Disclosure from './Disclosure.svelte';
	import InfoButton from './InfoButton.svelte';
	import SectionTitle from './SectionTitle.svelte';
	import Trophy from '@lucide/svelte/icons/trophy';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';

	let { ex, entries = [] } = $props();

	const REP_LIMIT = 10;
	const tracking = $derived(trackingOf(ex));
	const series = $derived(exerciseSeries(entries, ex.key, tracking, volumeFactor(loadRefOf(ex) === 'per_dumbbell' ? 'per_dumbbell' : '')));
	const tiles = $derived(bestTiles(series, tracking));
	const rows = $derived(repRecords(entries, ex.key, tracking));
	const withRows = $derived(tracking === 'weight_reps' || tracking === 'assisted');
	let repHelp = $state(false);
</script>

{#snippet repTable(list)}
	<div class="tablewrap">
		<table class="reps">
			<thead><tr><th>{tracking === 'assisted' ? 'Gegengewicht' : 'Gewicht'}</th><th>Meiste Wdh</th><th>Zuerst am</th></tr></thead>
			<tbody>
				{#each list as r (r.kg)}
					<tr class:beaten={r.beaten}>
						<td>{fmtNum(r.kg, 2)}&nbsp;kg</td>
						<td><span class="rv">{r.reps}{#if r.trophy}<Trophy class="cup" aria-hidden="true" /><span class="sr-only">{' · '}jüngster nicht übertroffener Wert</span>{/if}{#if r.beaten}<span class="beat">{' '}übertroffen</span>{/if}</span></td>
						<td><span class="rv">{fmtDate(r.date)}{#if r.pending}<CloudUpload class="cloud" aria-hidden="true" /><span class="sr-only">{' · '}noch nicht hochgeladen</span>{/if}</span></td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/snippet}

{#if tiles.length}
	<div class="tiles" data-testid="best-tiles">
		{#each tiles as t (t.key)}<div><span class="k">{t.label}</span><b>{tracking === 'assisted' && t.key === 'kg' && t.value === 0 ? 'ohne' : `${fmtNum(t.value, t.key === 'volume' ? 0 : 2)}${t.unit ? `\u00a0${t.unit}` : ''}`}</b></div>{/each}
	</div>
{/if}
{#if withRows}
	<section class="reprec">
		<div class="sthelp"><SectionTitle icon={Trophy} level={3} title="Meiste Wdh je Gewicht" />{#if rows.length}<InfoButton small kind="info" title="So liest du die Tabelle" controls="rep-help" bind:open={repHelp} />{/if}</div>
		{#if repHelp}<p class="tl-bubble" id="rep-help"><b class="tl-bubble-title">So liest du die Tabelle</b>Je Gewicht die meisten Wiederholungen in einem Arbeitssatz und der Tag, an dem du sie zuerst geschafft hast. Der Pokal steht beim jüngsten Wert, der nicht übertroffen ist.</p>{/if}
		{#if rows.length}
			<p class="mute small legend"><Trophy class="cup" aria-hidden="true" />Pokal: aktueller Bestwert</p>
			{@render repTable(rows.slice(0, REP_LIMIT))}
			{#if rows.length > REP_LIMIT}
				<Disclosure summary="Alle {tracking === 'assisted' ? 'Gegengewichte' : 'Gewichte'} ({rows.length - REP_LIMIT} weitere)">{@render repTable(rows.slice(REP_LIMIT))}</Disclosure>
			{/if}
		{:else}
			<p class="mute">Bisher nur Sätze ohne {tracking === 'assisted' ? 'Gegengewicht' : 'Gewicht'} – die Tabelle erscheint mit dem ersten Satz mit {tracking === 'assisted' ? 'Gegengewicht' : 'Gewicht'}.</p>
		{/if}
	</section>
{/if}

<style>
	.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; }
	.tiles div { background: var(--muted); border-radius: var(--radius-control); padding: 8px 10px; display: grid; align-content: start; gap: 2px; }
	.tiles b { font-size: var(--fs-xl); }
	.reprec { margin-top: var(--section-head-gap); }
	.reprec > p { margin: 0; font-size: var(--fs-md); line-height: 1.45; }
	.sthelp { display: flex; align-items: center; gap: 4px; }
	.legend { display: flex; align-items: center; gap: 6px; }
	.legend :global(.cup) { width: 16px; height: 16px; color: var(--record-ink); }
	.mute { color: var(--muted-foreground); }
	.small { font-size: var(--fs-sm); }
	.rv { display: inline-flex; align-items: center; gap: 6px; }
	.reps :global(.cup) { width: 18px; height: 18px; flex: none; color: var(--record-ink); }
	.reps :global(.cloud) { width: 16px; height: 16px; flex: none; color: var(--muted-foreground); }
	.reps tr.beaten td { color: var(--muted-foreground); }
	.beat { font-size: var(--fs-sm); }
</style>
