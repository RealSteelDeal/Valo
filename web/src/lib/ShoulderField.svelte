<!--
	Schulterwert 0–10 im Abschluss der Einheit und beim Bearbeiten: eine Beschriftung mit der Skala, direkt dahinter
	der Info-Knopf (Verschlanken N10) mit einer Blase unter der Zeile (kurze Erklärung ohne Daten und Quelle). Gilt für
	jedes Konto; die Listen zeigen weiter nur „Schulter 2“. L-E16 (mit L-T16): Knopfraster wie bei der Anstrengung statt
	Regler, Reihe 1 „0“–„5“, Reihe 2 „6“–„10“, je 44 px, Radiogruppe (nur ein Tipp auf einen anderen Wert ändert die
	Wahl). Startet leer (null = nicht angegeben, UX-Prüfung E2); „Wert entfernen“ setzt wieder auf leer.
-->
<script>
	import InfoButton from './InfoButton.svelte';
	import { radioGroup } from './radioGroup.js';
	import Check from '@lucide/svelte/icons/check';

	let { value = $bindable(null), onchange, class: cls = '' } = $props();
	const unset = $derived(value == null);
	const VALUES = Array.from({ length: 11 }, (_, i) => i);
	function pick(v) {
		if (value === v) return;
		value = v;
		onchange?.();
	}
	function clear() {
		value = null;
		onchange?.();
	}
	const uid = $props.id();
	let info = $state(false);
</script>

<div class="shoulder {cls}">
	<div class="sh-row">
		<span class="sh-head">
			<span class="sh-lbl" id="{uid}-lbl">Schulter (0 = keine, 10 = stark)</span>
			<InfoButton label="Warum: Schulter" controls="{uid}-why" bind:open={info} />
		</span>
	</div>
	{#if info}
		<p class="tl-bubble sh-txt" id="{uid}-why">Der Wert zeigt Veränderungen über Wochen – im Verlauf unter „Schulter“ und als Hinweis, wenn er steigt. Keine Diagnose.</p>
	{/if}
	<div class="sh-grid" role="radiogroup" aria-labelledby="{uid}-lbl" use:radioGroup={{ follow: false }}>
		{#each VALUES as v (v)}
			<button type="button" role="radio" aria-checked={value === v} onclick={() => pick(v)}>{#if value === v}<Check aria-hidden="true" />{/if}{v}</button>
		{/each}
	</div>
	{#if unset}<small class="sh-hint">Noch nicht angegeben. Tipp auf eine Zahl.</small>
	{:else}<button type="button" class="tl-textbtn sh-clear" onclick={clear}>Wert entfernen</button>{/if}
</div>

<style>
	.shoulder { display: grid; gap: 4px; }
	.sh-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 44px; }
	.sh-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
	.sh-lbl { font-weight: 600; min-width: 0; }
	.sh-hint { color: var(--mute); font-size: var(--fs-sm); }
	/* Reihe 1: 0–5, Reihe 2: 6–10 (sechs Spalten, die zweite Reihe lässt die letzte frei) */
	.sh-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; }
	.sh-grid button { min-height: 44px; padding: 0; gap: 2px; font-size: var(--fs-lg); font-variant-numeric: tabular-nums; }
	.sh-grid button :global(svg) { width: 14px; height: 14px; }
	.sh-grid button[aria-checked='true'] { background: var(--primary-soft); border-color: var(--primary); font-weight: 700; }
	.sh-clear { justify-self: start; min-height: 44px; }
</style>
