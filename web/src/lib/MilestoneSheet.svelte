<script>
	// Sheet „Meilensteine“ (Erfolge EF-2 = P3-5, Konzept docs/konzepte/erfolge.md C1, auswertung-p3.md 3.7): je Reihe
	// die erreichten und das nächste offene Abzeichen (kein Raster voller Schlösser), erreicht mit Medaille in
	// `--record` und Datum, offen mit Schloss und Rest. „Neu“ = erreicht, aber nie gefeiert (z. B. nachgetragen oder
	// gedämpft); die Seite merkt sie beim Öffnen als gefeiert, `fresh` hält die Markierung, solange das Sheet offen ist.
	// Keine Punkte, keine Rangliste, kein Vergleich mit anderen.
	import BottomSheet from './BottomSheet.svelte';
	import InfoButton from './InfoButton.svelte';
	import CiteText from './CiteText.svelte';
	import Medal from '@lucide/svelte/icons/medal';
	import Lock from '@lucide/svelte/icons/lock';
	import { milestoneGrid, milestoneTitle, restText, MILESTONE_WHY } from './milestones.js';

	/** list: aus `milestoneState`; fresh: Kennungen, die beim Öffnen neu waren. */
	let { open = false, list = [], fresh = [], onclose } = $props();
	const uid = $props.id();
	let whyOpen = $state(false);
	const grid = $derived(milestoneGrid(list));
	const reached = $derived(list.filter((m) => m.reached).length);
	const dateText = (k) => {
		const [y, m, d] = String(k).split('-').map(Number);
		return `${d}.${m}.${y}`;
	};
</script>

<BottomSheet {open} {onclose} title="Meilensteine" class="milesheet">
	<div class="lead">
		<p>{reached} von {list.length} erreicht</p>
		<InfoButton label="Warum: Meilensteine" controls="{uid}-why" bind:open={whyOpen} />
	</div>
	{#if whyOpen}<div class="tl-bubble" id="{uid}-why"><CiteText text={MILESTONE_WHY} /></div>{/if}
	{#each grid as row (row.series)}
		<section class="mrow" aria-labelledby="{uid}-{row.series}">
			<h3 class="tl-group-label" id="{uid}-{row.series}">{row.label}</h3>
			<ul class="tiles">
				{#each row.items as m (m.id)}
					<li class="tile" data-id={m.id} data-reached={m.reached}>
						{#if m.reached}
							<span class="badge got" aria-hidden="true"><Medal /></span>
						{:else}
							<span class="badge lock" aria-hidden="true"><Lock /></span>
						{/if}
						<b class="mt">{milestoneTitle(m)}</b>
						{#if m.reached}
							<span class="ms"><span class="sr-only">{'erreicht am '}</span>{dateText(m.reachedAt)}</span>
							{#if fresh.includes(m.id)}<span class="new">Neu</span>{/if}
						{:else}
							<!-- in der schmalen Kachel darf „noch“ eine eigene Zeile haben, Zahl und Einheit bleiben zusammen (Korrektur B2, B20) -->
							<span class="ms"><span class="sr-only">{'offen, '}</span>{restText(m).replace('noch\u00a0', 'noch ')}</span>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/each}
	<p class="foot">Erreicht bleibt erreicht, solange die Einheiten dazu gespeichert sind.</p>
</BottomSheet>

<style>
	.lead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.lead p { margin: 0; font-size: var(--fs-base); font-weight: 600; color: var(--foreground); }
	.mrow { margin-top: 16px; }
	.mrow h3 { margin: 0 0 8px; }
	.tiles { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
	.tile {
		display: grid; justify-items: center; align-content: start; gap: 4px; padding: 12px 4px; text-align: center;
		border: 1px solid var(--border); border-radius: var(--card-radius); background: var(--card);
	}
	.badge { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; }
	.badge :global(svg) { width: 26px; height: 26px; }
	.badge.got { background: var(--record); color: var(--on-record); }
	.badge.lock { border: 1px dashed var(--control-border); color: var(--muted-foreground); background: var(--muted); }
	.mt { font-size: var(--fs-md); line-height: 1.25; color: var(--foreground); }
	.ms { font-size: var(--fs-sm); line-height: 1.25; color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	.tile[data-reached='false'] .mt { color: var(--muted-foreground); }
	.new { font: 700 var(--fs-xs)/1 var(--font-sans); padding: 4px 8px; border-radius: var(--chip-radius); background: var(--record-soft); color: var(--record-ink); }
	.foot { margin: 16px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted-foreground); }
</style>
