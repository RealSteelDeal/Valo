<script>
	import Dots from '$lib/Dots.svelte';
	import { endText } from '$lib/yearReview';
	import { milestoneName, restText } from '$lib/milestones';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Target from '@lucide/svelte/icons/target';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { useHistory } from './context.js';

	// Meilensteine, Monatsaufgabe und „Dein Jahr“ in einer Karte.
	const hs = useHistory();
	const { medalTotal, openMiles, openYear } = hs;
	const milesSum = $derived(hs.milesSum);
	const yearRow = $derived(hs.yearRow);
	const monthRowV = $derived(hs.monthRowV);
	const medals = $derived(hs.medals);
</script>

{#if milesSum || yearRow || monthRowV}
	<section class="card achieve">
		{#if milesSum}
			<!-- Erfolge als Medaillen-Reihe (C1, Ebene 2): die ganze Fläche öffnet das Raster; „Neu“ nennt einen ungefeierten -->
			<button type="button" class="miles" aria-haspopup="dialog" onclick={openMiles} data-testid="miles-row">
				<span class="mhead">
					<span class="stitle">Meilensteine</span>
					<span class="mcount">{milesSum.reached} von {medalTotal}<ChevronRight class="schev" aria-hidden="true" /></span>
				</span>
				<span class="medals" aria-hidden="true">
					{#each medals as m (m.id)}
						<span class="mcell"><span class="medal">{m.n}</span><span class="mword">{m.word}</span></span>
					{/each}
					{#if milesSum.next}
						<span class="mcell next"><span class="medal open">{milesSum.next.threshold}</span><span class="mword">{restText(milesSum.next)}</span></span>
					{/if}
				</span>
				{#if milesSum.fresh.length || !milesSum.next}<span class="ssub">{#if milesSum.fresh.length}<b class="mnew">Neu:</b>{' '}{milestoneName(milesSum.fresh[0])}{#if milesSum.fresh.length > 1}{` · +${milesSum.fresh.length - 1}`}{/if}{:else}Alle erreicht{/if}</span>{:else}<span class="sr-only">Als Nächstes: {milestoneName(milesSum.next)} · {restText(milesSum.next)}</span>{/if}<!-- sichtbar trägt „noch X“ die offene Medaille (V8) -->
			</button>
		{/if}
		{#if monthRowV}
		<!-- Monatsaufgabe (EF-5): wählen bzw. Stand, neutral; nicht geschafft endet sie still -->
		<button type="button" class="streakrow" aria-haspopup="dialog" onclick={() => (hs.monthOpen = true)} data-testid="month-row" data-state={monthRowV.state}>
			<span class="sico" aria-hidden="true"><Target /></span>
			<span class="sbody">
				{#if monthRowV.state === 'choose'}
					<span class="stitle">{monthRowV.again ? 'Neue Monatsaufgabe wählen?' : 'Monatsaufgabe wählen'}</span>
					<span class="ssub">Eine Aufgabe für den {monthRowV.name} aus deinem Plan</span>
				{:else}
					<span class="stitle">Monatsaufgabe {monthRowV.name}</span>
					<Dots class="ssub" text={`${monthRowV.task.title} · ${monthRowV.state === 'done' ? 'geschafft' : monthRowV.progress.text}`} />
				{/if}
			</span>
			<ChevronRight class="schev" aria-hidden="true" />
		</button>
		{/if}
		{#if yearRow}
		<!-- Zeile „Dein Jahr“ (H2, Ebene 2): einmal „Neu“, bis das Sheet geöffnet wurde -->
		<button type="button" class="streakrow" aria-haspopup="dialog" onclick={openYear} data-testid="year-row">
			<span class="sico" aria-hidden="true"><Sparkles /></span>
			<span class="sbody">
				<span class="stitle">{yearRow.fresh ? `Dein Jahr ${yearRow.year} ist da` : `Dein Jahr ${yearRow.year}`}</span>
				<span class="ssub">{#if yearRow.fresh}<b class="mnew">Neu:</b>{' '}deine Zahlen zum Durchtippen{:else}Noch einmal ansehen · bis {endText(yearRow.end)}{/if}</span>
			</span>
			<ChevronRight class="schev" aria-hidden="true" />
		</button>
	{/if}
	</section>
{/if}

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
	/* zwei Zeilen untereinander (Serie, Meilensteine): die obere ohne Rand unten, ohne Abstand dazwischen */
	.streakrow:has(+ .streakrow) { margin-bottom: 0; border-radius: 0; }
	.streakrow + .streakrow { margin-top: 0; }
	.mnew { color: var(--record-ink); font-weight: 700; }
	.sico { flex: none; display: grid; place-items: center; width: 32px; color: var(--record-ink); }
	.sico :global(svg) { width: var(--acc-icon); height: var(--acc-icon); }
	.sbody { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.stitle { font: var(--acc-title-font); color: var(--foreground); }
	.ssub, .achieve :global(.ssub) { font-size: var(--acc-teaser-size); line-height: 1.35; color: var(--muted-foreground); }
	.streakrow :global(.schev), .miles :global(.schev) { flex: none; width: 20px; height: 20px; color: var(--info-ink); }
	.medal { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--record-soft); border: 1px solid var(--record); color: var(--record-ink); font: 800 var(--fs-xs)/1 var(--num-font); font-variant-numeric: tabular-nums; }
	.medal.open { background: var(--card); border: 1.5px dashed var(--control-border); color: var(--muted-foreground); }
	/* Erfolge: die ganze Fläche ist der Knopf zum Raster */
	.achieve { padding: 0; }
	.miles { display: grid; gap: 10px; justify-items: stretch; justify-content: stretch; align-items: start; width: 100%; padding: var(--card-pad); text-align: left; border: 0; border-radius: var(--card-radius); background: transparent; color: var(--foreground); font: inherit; }
	.miles:focus-visible { outline-offset: -3px; }
	.mhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.mcount { display: inline-flex; align-items: center; gap: 2px; font-size: var(--fs-md); color: var(--muted-foreground); white-space: nowrap; }
	.medals { display: flex; justify-content: flex-start; gap: 10px; flex-wrap: wrap; }
	.mcell { display: grid; justify-items: center; gap: 4px; min-width: 48px; }
	.mcell .medal { width: 40px; height: 40px; font-size: var(--fs-xs); }
	.mword { font-size: var(--fs-xs); line-height: 1.2; color: var(--muted-foreground); white-space: nowrap; }
	.achieve .streakrow { margin: 0; width: 100%; border-radius: 0 0 var(--card-radius) var(--card-radius); }
	.achieve .streakrow:first-child { border-top: 0; border-radius: var(--card-radius); }
</style>
