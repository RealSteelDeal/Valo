<script>
	import { weekdayDay } from '$lib/progressField';
	import WeekRings from '$lib/WeekRings.svelte';
	import Flame from '@lucide/svelte/icons/flame';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import Medal from '@lucide/svelte/icons/medal';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { useHistory } from './context.js';

	// Serienpfad: Kopf „Serie“ (Einstieg ins Pausieren), je Woche ein Ringpaar, nächste Medaille.
	const hs = useHistory();
	const { openStreak } = hs;
	const now = $derived(hs.now);
	const streak = $derived(hs.streak);
	const pause = $derived(hs.pause);
	const pathWeeks = $derived(hs.pathWeeks);
	const nextSerie = $derived(hs.nextSerie);
	const pathNote = $derived(hs.pathNote);
	const showStreak = $derived(hs.showStreak);
</script>

<section class="card series" data-testid="series-path">
	{#if showStreak}
		<!-- Kopf als Zeile „Serie“ (A21, Ebene 2): einziger Einstieg in „Serie pausieren“ -->
		<button type="button" class="streakrow top" aria-haspopup="dialog" onclick={openStreak} data-testid="streak-row">
			<span class="sico" aria-hidden="true">{#if pause.current}<CirclePause />{:else}<Flame />{/if}</span>
			<span class="sbody">
				<span class="stitle">Serie · {streak}&nbsp;{streak === 1 ? 'Woche' : 'Wochen'} in Folge</span>
				<span class="ssub">{#if hs.pauseWeek}{streak ? 'bleibt in der Pause erhalten' : 'Pause läuft'}{:else if pause.current}pausiert bis {weekdayDay(hs.pauseSpan.to)}{:else if pause.next}Pause ab {weekdayDay(pause.next.from)}{:else}Pausieren, wenn eine Woche ausfällt{/if}</span>
			</span>
			<ChevronRight class="schev" aria-hidden="true" />
		</button>
	{:else}
		<h2 class="ptitle"><Flame class="pflame" aria-hidden="true" />Serie</h2>
	{/if}
	<ol class="path" aria-label="Letzte {pathWeeks.length} {pathWeeks.length === 1 ? 'Woche' : 'Wochen'}: {pathWeeks.filter((w) => w.rings.met).length} geschafft">
		{#each pathWeeks as w (w.key)}
			<li class:met={w.rings.met} class:paused={w.paused && !w.rings.met} class:pcur={w.key === now.key && !w.rings.met} data-week={w.key}>
				<!-- Laufende Woche nur als Punkt „jetzt“; ihren Ring zeigt die Karte „Diese Woche“ (V8) -->
				{#if w.key === now.key && !w.rings.met}<span class="pdot" aria-hidden="true"></span>{:else}<WeekRings rings={w.rings} size={34} draw={false} gold={w.rings.met} show={false} />{/if}
				<span class="plabel">{w.label}</span>
			</li>
		{/each}
		{#if nextSerie}
			<li class="pmedal" data-id={nextSerie.id}>
				<span class="medal open" aria-hidden="true"><Medal /></span>
				<span class="plabel">{nextSerie.threshold}&nbsp;Wo.</span>
			</li>
		{/if}
	</ol>
	{#if pathNote}<p class="pnote">{pathNote}</p>{/if}
</section>

<style>
	section { margin-top: var(--section-gap); }
	/* Zeile „Serie“ im Look einer Akkordeon-Zeile (.tl-acc-link), unten in der Wochenkarte */
	.streakrow {
		display: flex; width: calc(100% + 2 * var(--card-pad)); margin: 12px calc(-1 * var(--card-pad)) calc(-1 * var(--card-pad)); gap: 12px;
		min-height: var(--acc-row-min); padding: 10px var(--card-pad); justify-content: flex-start; text-align: left;
		border: 0; border-top: 1px solid var(--border); border-radius: 0 0 var(--card-radius) var(--card-radius); background: transparent;
		color: var(--foreground); font: inherit;
	}
	.streakrow:focus-visible { outline-offset: -3px; }
	.sico { flex: none; display: grid; place-items: center; width: 32px; color: var(--record-ink); }
	.sico :global(svg) { width: var(--acc-icon); height: var(--acc-icon); }
	.sbody { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.stitle { font: var(--acc-title-font); color: var(--foreground); }
	.ssub { font-size: var(--acc-teaser-size); line-height: 1.35; color: var(--muted-foreground); }
	.streakrow :global(.schev) { flex: none; width: 20px; height: 20px; color: var(--info-ink); }
	/* Serienpfad (Entscheidung 7. 12. 2026): Kopf als Zeile „Serie“ oben in der Karte, darunter pro Woche ein Ringpaar */
	.series { padding-top: 0; }
	.streakrow.top { margin: 0 calc(-1 * var(--card-pad)); border-top: 0; border-bottom: 1px solid var(--border); border-radius: var(--card-radius) var(--card-radius) 0 0; }
	.ptitle { display: flex; align-items: center; gap: 8px; margin: 0; padding-top: var(--card-pad); font-size: var(--card-title-size); }
	.ptitle :global(.pflame) { width: 20px; height: 20px; color: var(--muted-foreground); }
	.path { list-style: none; display: flex; align-items: flex-start; justify-content: space-between; gap: 4px; margin: 14px 0 0; padding: 0; position: relative; }
	/* Pfad: eine Linie hinter den Ringen verbindet die Wochen */
	.path::before { content: ''; position: absolute; left: 17px; right: 17px; top: 16px; border-top: 2px dashed var(--border); }
	.path li { position: relative; display: grid; justify-items: center; gap: 4px; min-width: 0; background: radial-gradient(circle 19px at 50% 17px, var(--card) 96%, transparent); }
	.path li.paused :global(.wring) { opacity: .45; }
	.pdot { width: 34px; height: 34px; display: grid; place-items: center; }
	.pdot::before { content: ''; width: 12px; height: 12px; border-radius: 50%; background: var(--primary); }
	.path li.pcur .plabel { color: var(--foreground); font-weight: 600; }
	.plabel { font-size: var(--fs-xs); line-height: 1.2; color: var(--muted-foreground); white-space: nowrap; font-variant-numeric: tabular-nums; }
	.path li:last-child .plabel, .path li.met .plabel { color: var(--foreground); }
	.medal { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--record-soft); border: 1px solid var(--record); color: var(--record-ink); font: 800 var(--fs-xs)/1 var(--num-font); font-variant-numeric: tabular-nums; }
	.medal :global(svg) { width: 18px; height: 18px; }
	.medal.open { background: var(--card); border: 1.5px dashed var(--control-border); color: var(--muted-foreground); }
	.pnote { margin: 10px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted-foreground); }
</style>
