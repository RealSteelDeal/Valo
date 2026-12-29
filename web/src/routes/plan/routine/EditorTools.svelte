<script>
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';
	import { useEditor } from './context.js';

	// Werkzeugzeile: „Sätze je Muskelgruppe“, „Sortieren“ und die Markierungen Meiden und klären.
	const ed = useEditor();
	const vol = $derived(ed.vol);
	const sorting = $derived(ed.sorting);
	const canSort = $derived(ed.canSort);
	const flagSets = $derived(ed.flagSets);
</script>

{#if vol || canSort}
	<!-- Werkzeugzeile unter dem Kopf: „Sätze je Muskelgruppe ›“ (Einfach 3.9; Zahlen, Tabelle und Hinweise im Sheet, ein
	     Meiden-Hinweis bleibt als Schild sichtbar) und rechts „Sortieren“/„Fertig“ (N22) – im Kopf ließ er bei 360 px
	     vom Namen nur „Ganzkörpe“ übrig -->
	<div class="etools">
		{#if vol}
			<button class="volbtn" onclick={() => (ed.volOpen = true)}>
				<span class="vtx">Sätze je Muskelgruppe</span>
				<ChevronRight class="vchev" aria-hidden="true" />
			</button>
		{/if}
		{#if canSort}<button class="tl-textbtn esort" onclick={() => (ed.sorting = !sorting)}>{sorting ? 'Fertig' : 'Sortieren'}</button>{/if}
	</div>
{/if}
{#if flagSets.avoid.size || flagSets.ask.size}
	<button class="vflags tl-flags" data-routine-flags onclick={() => (ed.volOpen = true)}>
		{#if flagSets.avoid.size}<span class="tl-flag tl-flag--avoid"><ShieldExclamationPoint aria-hidden="true" />{flagSets.avoid.size} × Meiden</span>{/if}
		{#if flagSets.ask.size}<span class="tl-flag tl-flag--ask"><ShieldQuestionMark aria-hidden="true" />{flagSets.ask.size} × mit Behandlungsteam klären</span>{/if}
	</button>
{/if}

<style>
	.volbtn { width: fit-content; min-height: 44px; margin: 8px 0 0; padding: 8px 4px 8px 2px; gap: 6px; justify-content: flex-start; text-align: left; border: 0; background: transparent; color: var(--foreground); font-size: var(--fs-md); font-weight: 500; line-height: 1.4; }
	.vtx { min-width: 0; }
	.volbtn :global(.vchev) { width: 18px; height: 18px; flex: none; color: var(--muted-foreground); }
	.vflags { display: flex; width: fit-content; min-height: 44px; margin: 2px 0 0; padding: 4px 2px; justify-content: flex-start; border: 0; background: transparent; text-align: left; }
	.etools { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
	.etools .volbtn { margin: 0; }
	.esort { flex: none; margin-left: auto; }
</style>
