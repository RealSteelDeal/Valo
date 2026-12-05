<script>
	// Wiederholungen in Reserve (RIR) für einen Arbeitssatz: 0 · 1 · 2 · 3 · 4+ und „Versagen“.
	// Nie Pflicht; erneutes Antippen desselben Werts nimmt ihn zurück. Gespeichert wird rpe = 10 − RIR.
	import { onMount } from 'svelte';
	import { RIR_OPTIONS, rirToRpe, rpeToRir } from './sets.js';
	import Disclosure from './Disclosure.svelte';
	import CiteText from './CiteText.svelte';

	/**
	 * title: Zeile links („Satz 2 · Wdh in Reserve?“), label: Name der Gruppe für Screenreader, onpick({ rpe, failure }).
	 * reveal: beim Erscheinen so weit scrollen, dass die Zeile nicht unter Leiste, Hinweis oder Pausen-Panel liegt
	 * (Abstand unten über --reveal-bottom der Seite). withFailure: Knopf „Versagen“ (aus, wenn daneben ein eigener Schalter steht).
	 * Darunter „Was heißt das?“ (Ebene 2): Der Fachbegriff RIR steht nur dort in Klammern.
	 */
	let { title, label, rpe = 0, failure = false, reveal = false, withFailure = true, onpick } = $props();
	let el;
	onMount(() => {
		if (!reveal) return;
		// erst nach dem Layout (Pausen-Panel, Hinweis) messen
		const id = requestAnimationFrame(() => requestAnimationFrame(() => {
			const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
			el?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
		}));
		return () => cancelAnimationFrame(id);
	});

	const cur = $derived(failure ? null : rpeToRir(rpe));
	const pickRir = (v) => onpick?.(cur === v ? { rpe: 0, failure: false } : { rpe: rirToRpe(v), failure: false });
	const EXPLAIN = 'Wie viele Wiederholungen du noch geschafft hättest (Reserve, englisch RIR): 2 in Reserve heißt, zwei wären noch gegangen, „Versagen“ heißt, keine mehr. Freiwillig; damit lässt sich das Gewicht feiner anpassen [13].';
	const toggleFailure = () => onpick?.(failure ? { rpe: 0, failure: false } : { rpe: 10, failure: true });
</script>

<div class="rir" bind:this={el}>
	<div class="rhead">
		<span class="rt">{title}</span>
		{#if withFailure}<button type="button" class="fail" aria-pressed={!!failure} onclick={toggleFailure}>Versagen</button>{/if}
	</div>
	<div class="rgrid" role="radiogroup" aria-label={label}>
		{#each RIR_OPTIONS as v (v)}
			<button type="button" role="radio" aria-checked={cur === v} aria-label="{v >= 4 ? '4 oder mehr' : v} in Reserve" onclick={() => pickRir(v)}>{v >= 4 ? '4+' : v}</button>
		{/each}
	</div>
	<Disclosure class="rexp" variant="info" summary="Was heißt das?">
		<CiteText text={EXPLAIN} />
	</Disclosure>
</div>

<style>
	.rir { scroll-margin-bottom: var(--reveal-bottom, 16px); display: grid; gap: 8px; margin-top: 10px; padding: 10px; border-radius: var(--card-radius); background: var(--soft); }
	.rhead { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 22px; }
	.rt { font-size: 14px; font-weight: 600; color: var(--ink); min-width: 0; }
	.fail { flex: none; min-height: 44px; padding: 0 14px; font-size: 14px; background: var(--card); }
	/* Gewählt getönt, nicht gefüllt (Verschlanken N7); „Versagen“ in der Gefahr-Rolle */
	.fail[aria-pressed='true'] { background: var(--destructive-soft); border-color: var(--destructive); color: var(--destructive-ink); box-shadow: inset 0 0 0 1px var(--destructive); }
	.rgrid { display: grid; grid-template-columns: repeat(5, minmax(44px, 1fr)); gap: 6px; }
	.rgrid button { min-height: 44px; padding: 0; font: 700 18px var(--disp); font-variant-numeric: tabular-nums; background: var(--card); }
	.rexp { margin: -4px 0 -6px; }
	.rgrid button[aria-checked='true'] { background: var(--primary-soft); border-color: var(--primary); color: var(--primary-ink); box-shadow: inset 0 0 0 1px var(--primary); }
	/* Erscheint nach fast jedem Satz: nur kurz einblenden, keine Bewegung */
	@media (prefers-reduced-motion: no-preference) {
		.rir { transition: opacity 150ms var(--ease-out); }
		@starting-style { .rir { opacity: 0; } }
	}
</style>
