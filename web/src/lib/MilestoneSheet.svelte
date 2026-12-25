<script>
	// Sheet „Meilensteine“ (Erfolge EF-2 = P3-5, Konzept docs/konzepte/erfolge.md C1, auswertung-p3.md 3.7): je Reihe
	// die erreichten und das nächste offene Abzeichen (kein Raster voller Schlösser), erreicht mit Medaille in
	// `--record` und Datum, offen mit Schloss und Rest. „Neu“ = erreicht, aber nie gefeiert (z. B. nachgetragen oder
	// gedämpft); die Seite merkt sie beim Öffnen als gefeiert, `fresh` hält die Markierung, solange das Sheet offen ist.
	// Keine Punkte, keine Rangliste, kein Vergleich mit anderen.
	import { numDe } from './num.js';
	import BottomSheet from './BottomSheet.svelte';
	import InfoButton from './InfoButton.svelte';
	import CiteText from './CiteText.svelte';
	import Medal from '@lucide/svelte/icons/medal';
	import Lock from '@lucide/svelte/icons/lock';
	import Trophy from '@lucide/svelte/icons/trophy';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { milestoneGrid, milestoneTitle, restText, MILESTONE_WHY } from './milestones.js';

	/** list: aus `milestoneState`; fresh: Kennungen, die beim Öffnen neu waren. */
	/** records: letzte Bestwerte (L-W02), leer bei gedämpft; units: Gewichtsbezug je Übung (M-08, „kg je Hantel“); avoided: Meiden-Übungen ohne Gold; onrecord(key) öffnet die Übung. */
	let { open = false, list = [], fresh = [], records = [], avoided = new Set(), names = {}, units = {}, onrecord = undefined, onclose } = $props();
	let allRecs = $state(false);
	const REC_MAX = 5;
	const recText = (r) => r.type === 'time' ? `${r.seconds}\u00a0s` : r.kg ? `${numDe(r.kg)}\u00a0${units[r.key] || 'kg'}\u00a0×\u00a0${r.reps}` : `${r.reps}\u00a0Wdh`;
	const recDay = (d) => `${d.toLocaleDateString('de-AT', { weekday: 'short' })}, ${d.getDate()}.${d.getMonth() + 1}.`;
	const recMonths = $derived.by(() => {
		const out = [];
		for (const r of records.slice(REC_MAX)) {
			const label = r.date.toLocaleDateString('de-AT', { month: 'long', year: 'numeric' });
			if (out.at(-1)?.label !== label) out.push({ label, rows: [] });
			out.at(-1).rows.push(r);
		}
		return out;
	});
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
	{#if records.length}
		<section class="mrow recs" aria-labelledby="{uid}-recs" data-testid="recent-records">
			<h3 class="tl-group-label" id="{uid}-recs">Letzte Bestwerte</h3>
			<ul class="rlist">
				{#each records.slice(0, REC_MAX) as r, i (i)}{@render recRow(r)}{/each}
			</ul>
			{#if records.length > REC_MAX}
				{#if allRecs}
					{#each recMonths as m (m.label)}
						<h4 class="rmonth">{m.label}</h4>
						<ul class="rlist">{#each m.rows as r, i (i)}{@render recRow(r)}{/each}</ul>
					{/each}
				{/if}
				<button type="button" class="tl-textbtn" aria-expanded={allRecs} onclick={() => (allRecs = !allRecs)}>{allRecs ? 'Weniger Bestwerte' : 'Alle Bestwerte'}</button>
			{/if}
		</section>
	{/if}
	<p class="foot">Erreicht bleibt erreicht, solange die Einheiten dazu gespeichert sind.</p>
</BottomSheet>

{#snippet recRow(r)}
	<li><button type="button" class="rrow" data-gold={!avoided.has(r.key) || undefined} onclick={() => onrecord?.(r.key)}>
		<Trophy class="rcup" aria-hidden="true" />
		<span class="rname">{names[r.key] || r.key}</span>
		<span class="rval">{recText(r)} · {recDay(r.date)}</span>
		<ChevronRight class="rchev" aria-hidden="true" />
	</button></li>
{/snippet}

<style>
	.recs { margin-top: 16px; }
	.rlist { list-style: none; margin: 0; padding: 0; }
	.rrow { display: flex; width: 100%; align-items: center; gap: 8px; min-height: 44px; padding: 6px 0; border: 0; border-bottom: 1px solid var(--border); background: transparent; color: var(--foreground); font: inherit; text-align: left; }
	.rrow :global(.rcup) { flex: none; width: 18px; height: 18px; color: var(--muted-foreground); }
	.rrow[data-gold] :global(.rcup) { color: var(--record-ink); }
	.rname { flex: 1; min-width: 0; font-size: var(--fs-base); }
	.rval { font-size: var(--fs-sm); color: var(--muted-foreground); white-space: nowrap; }
	.rrow :global(.rchev) { flex: none; width: 16px; height: 16px; color: var(--info-ink); }
	.rmonth { margin: 12px 0 4px; font-size: var(--fs-md); font-weight: 600; }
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
