<script>
	import { goto } from '$app/navigation';
	import ReportButton from '$lib/ReportButton.svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import { useEditor } from './context.js';

	// Kopf: Zurück, Name der Routine als Eingabe, Eckdaten, „Mehr“.
	const ed = useEditor();
	const form = $derived(ed.form);
	const errs = $derived(ed.errs);
	const metaText = $derived(ed.metaText);
</script>

<header class="ehead">
	<button class="back" aria-label="Zurück zum Plan" onclick={() => goto('/plan')}><ChevronLeft /></button>
	{#if form}
		<div class="etitle">
			<!-- Seitentitel für Screenreader; sichtbar ist der Name als Eingabe im Titel-Stil (Konzept 11, Editor-Kopf) -->
			<h1 class="sr-only">{form.name || 'Routine'}</h1>
			<!-- Feld so breit wie der Name (Spiegeltext in `data-v`), Stift daneben; passt er nicht mehr in die Zeile, bricht er
			     in die verborgene zweite Zeile um – der Name bleibt ganz lesbar (Review E9). Als label: ein Tipp auf den Stift setzt den Cursor -->
			<label class="enamew"><span class="enamesz" data-v={form.name || 'Routine'}><input class="ename" size="1" aria-label="Name der Routine" bind:value={form.name} maxlength="60" enterkeyhint="done" autocomplete="off" aria-invalid={!!errs.name} onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></span><Pencil class="epen" aria-hidden="true" /></label>
			<small>{metaText}</small>
			<ReportButton class="tl-report--line ereport" />
		</div>
		<button class="emore" aria-label="Mehr zur Routine" onclick={() => (ed.menu = true)}><Ellipsis aria-hidden="true" /></button>
	{:else}
		<ReportButton class="ereport ereport--alone" />
	{/if}
</header>

<style>
	.ehead {
		position: sticky; top: 0; z-index: 6; display: flex; align-items: center; gap: 8px;
		margin: 0 calc(-1 * var(--page-pad)); padding: calc(8px + var(--veil-pad) + env(safe-area-inset-top)) var(--page-pad) 8px; margin-top: calc(-1 * env(safe-area-inset-top));
		background: color-mix(in oklch, var(--background) 86%, transparent); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
		border-bottom: 1px solid var(--border);
	}
	.etitle { position: relative; flex: 1; min-width: 0; display: grid; }
	/* Melden: Sprechblase am rechten Ende der Unterzeile – im Fluss neben „Mehr“ schnitte sie bei 360 px den Namen ab */
	.etitle :global(.ereport) { right: -6px; bottom: -13px; }
	.etitle:has(:global(.ereport)) small { padding-right: 30px; }
	.ehead :global(.ereport--alone) { margin-left: auto; margin-right: -8px; }
	.ename {
		grid-area: 1 / 1; width: 100%; min-width: 0; min-height: 44px; padding: 0 6px; border: 1px solid transparent; background: transparent; color: var(--heading);
		font: var(--heading-weight) var(--fs-3xl)/1.1 var(--font-heading); font-stretch: var(--page-title-sub-stretch); letter-spacing: var(--heading-tracking);
	}
	/* Titel-Schrift, aber nicht versal: Die Eingabe zeigt den Namen, wie er gespeichert wird, und typische Namen
	   („Ganzkörper · Krafttag“) passen bei 360 px noch ganz ins Feld (versal wären sie abgeschnitten) (G);
	   der Stift weicht dann (siehe .enamew), `typografie.spec.js` prüft es. */
	.ename:focus { border-color: var(--border); background: var(--card); }
	.etitle small { font-size: var(--fs-sm); color: var(--muted-foreground); padding-left: 0; }
	/* Eine Zeile (44 px), Umbruch verborgen: Der Stift steht nur, wenn er neben den ganzen Namen passt (G) */
	.enamew { display: flex; flex-wrap: wrap; align-items: center; column-gap: 2px; height: 44px; overflow: hidden; margin-left: -6px; }
	.enamesz { display: inline-grid; grid-template-columns: minmax(0, max-content); flex: 0 1 auto; min-width: 0; max-width: 100%; }
	/* Spiegeltext in Schrift und Polster des Felds: bestimmt dessen Breite */
	.enamesz::after {
		content: attr(data-v); grid-area: 1 / 1; visibility: hidden; white-space: pre; height: 0; overflow: hidden; padding: 0 6px; border: 1px solid transparent;
		font: var(--heading-weight) var(--fs-3xl)/1.1 var(--font-heading); font-stretch: var(--page-title-sub-stretch); letter-spacing: var(--heading-tracking);
	}
	.enamew:focus-within .enamesz { flex: 1 1 100%; grid-template-columns: minmax(0, 1fr); }
	.enamew :global(.epen) { flex: none; width: 16px; height: 16px; color: var(--muted-foreground); pointer-events: none; }
	.enamew:focus-within :global(.epen) { display: none; }
	.emore { flex: none; width: 44px; height: 44px; padding: 0; border-radius: 50%; background: var(--muted); border: 0; }
	.emore :global(svg) { width: 22px; height: 22px; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
