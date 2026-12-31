<script>
	import { radioGroup } from './radioGroup.js';
	// Wiederholungen in Reserve (RIR) für einen Arbeitssatz: 0 · 1 · 2 · 3 · 4+ und „Versagen“.
	// Nie Pflicht; erneutes Antippen desselben Werts nimmt ihn zurück. Gespeichert wird rpe = 10 − RIR.
	import { onMount } from 'svelte';
	import { RIR_OPTIONS, rirToRpe, rpeToRir } from './sets.js';
	import Disclosure from './Disclosure.svelte';
	import CiteText from './CiteText.svelte';
	import InfoButton from './InfoButton.svelte';

	/**
	 * title: Zeile links („Satz 2: Wie viele hättest du noch geschafft?“, RIR_ASK in cardline.js), label: Name der Gruppe für Screenreader, onpick({ rpe, failure }).
	 * reveal: beim Erscheinen so weit scrollen, dass die Zeile nicht unter Leiste, Hinweis oder Pausen-Panel liegt
	 * (Abstand unten über --reveal-bottom der Seite). withFailure: Knopf „Versagen“ (aus, wenn daneben ein eigener Schalter steht).
	 * Darunter „Was heißt das?“ (Ebene 2): Der Fachbegriff RIR steht nur dort in Klammern.
	 * compact: Hinweiszeile der Übungskarte (Verschlanken N18): ohne Fläche, der Info-Knopf („Was heißt das?“, Blase
	 * statt Aufklapp-Bereich) in der Titelzeile, darunter die fünf Werte und „Versagen“ – die Zeile bleibt so hoch wie
	 * ein Steigerungshinweis.
	 */
	let { title, label, rpe = 0, failure = false, reveal = false, withFailure = true, compact = false, onpick } = $props();
	const uid = $props.id();
	let info = $state(false);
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
	const EXPLAIN = 'Wie viele saubere Wiederholungen noch gegangen wären. 0: die letzte ging gerade noch. Versagen: die letzte ging nicht mehr ganz. Freiwillig, hilft beim Wählen des Gewichts [13].';
	const toggleFailure = () => onpick?.(failure ? { rpe: 0, failure: false } : { rpe: 10, failure: true });
</script>

<div class="rir" class:compact bind:this={el}>
	<div class="rhead">
		<span class="rt">{title}</span>
		{#if compact}<InfoButton small label="Was heißt das?" controls="{uid}-rir" bind:open={info} />{/if}
	</div>
	<!-- „Versagen“ als letzte Kachel in derselben Reihe (31. 12. 2026, E-018) -->
	<div class="rgrid" class:withfail={withFailure}>
		<div class="ropts" role="radiogroup" use:radioGroup aria-label={label}>
			{#each RIR_OPTIONS as v (v)}
				<button type="button" role="radio" aria-checked={cur === v} aria-label="{v >= 4 ? '4+: 4 oder mehr' : v} in Reserve" onclick={() => pickRir(v)}>{v >= 4 ? '4+' : v}</button>
			{/each}
		</div>
		{#if withFailure}<button type="button" class="fail" aria-pressed={!!failure} onclick={toggleFailure}>Versagen</button>{/if}
	</div>
	{#if compact}
		{#if info}<div class="tl-bubble" id="{uid}-rir"><CiteText text={EXPLAIN} /></div>{/if}
	{:else}
		<Disclosure class="rexp" variant="info" summary="Was heißt das?">
			<CiteText text={EXPLAIN} />
		</Disclosure>
	{/if}
</div>

<style>
	.rir { scroll-margin-bottom: var(--reveal-bottom, 16px); display: grid; gap: 8px; margin-top: 10px; padding: 10px; border-radius: var(--card-radius); background: var(--muted); }
	.rhead { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 22px; }
	.rt { font-size: var(--fs-md); font-weight: 600; color: var(--foreground); min-width: 0; }
	/* Kompakt: ohne eigene Fläche, die Hinweiszeile bzw. das Pausen-Panel trägt sie */
	.compact { margin-top: 0; padding: 0; background: transparent; gap: 4px; }
	.compact .rhead { gap: 6px; min-height: 24px; }
	.compact .rt { flex: 1; }
	.compact .tl-bubble { margin: 0; }
	.rgrid, .ropts { display: grid; gap: 6px; }
	.rgrid.withfail { grid-template-columns: minmax(0, 1fr) auto; }
	.ropts { grid-template-columns: repeat(5, minmax(44px, 1fr)); }
	.rgrid button { min-height: 44px; padding: 0; font: 700 var(--fs-2xl) var(--font-display); font-variant-numeric: tabular-nums; background: var(--card); }
	.rgrid .fail { padding: 0 8px; font: 700 var(--fs-md) var(--font-sans); }
	@media (max-width: 380px) { .rgrid, .ropts { gap: 4px; } .rgrid .fail { padding: 0 4px; font-size: var(--fs-sm); } }
	.rgrid button[aria-checked='true'] { background: var(--primary-soft); border-color: var(--primary); color: var(--primary-ink); box-shadow: inset 0 0 0 1px var(--primary); }
	/* Gewählt getönt, nicht gefüllt (Verschlanken N7); „Versagen“ in der Gefahr-Rolle */
	.rgrid .fail[aria-pressed='true'] { background: var(--destructive-soft); border-color: var(--destructive); color: var(--destructive-ink); box-shadow: inset 0 0 0 1px var(--destructive); }
	/* Erscheint nach fast jedem Satz: nur kurz einblenden, keine Bewegung */
	@media (prefers-reduced-motion: no-preference) {
		.rir { transition: opacity 150ms var(--ease-out); }
		@starting-style { .rir { opacity: 0; } }
	}
</style>
