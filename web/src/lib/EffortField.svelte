<!--
	Anstrengung der Einheit 1–10 (Session-RPE) als Regler mit großer Zahl und Ankerwort (Abschluss und Bearbeiten,
	19. 12. 2026, Variante B, Lukas; vorher Raster 5 × 2). 0 = keine Angabe. `suggested`: Wert, den die App aus den
	Reserve-Angaben vorgeschlagen hat (`effortSuggestion`); solange er unverändert steht, sagt eine Zeile darunter, woher
	er kommt (F). „Wert entfernen“ setzt auf keine Angabe.
-->
<script>
	import ScaleSlider from './ScaleSlider.svelte';
	import { rpeLabel } from './metrics.js';

	let { value = $bindable(0), suggested = 0, title = 'Wie anstrengend war die Einheit?', onchange, class: cls = '' } = $props();
	const has = $derived(Number(value) >= 1);
	const fromSuggestion = $derived(has && suggested > 0 && Number(value) === suggested);
	const uid = $props.id();
	function clear() {
		value = 0;
		onchange?.();
	}
</script>

<div class="effort {cls}">
	<span class="ef-q" id="{uid}-q">{title}</span>
	{#if has}<p class="ef-val" aria-hidden="true"><b>{value}</b><span class="ef-w">{rpeLabel(Number(value))}</span></p>{/if}
	<ScaleSlider bind:value min={1} max={10} labelledby="{uid}-q" thumbNum={false} valueText={(v) => `Anstrengung ${v}/10 · ${rpeLabel(v)}`} ends={['1 sehr leicht', '10 maximal']} {onchange} />
	{#if fromSuggestion}<p class="ef-note">Vorschlag aus der Reserve deiner Sätze. Schieben, wenn es sich anders angefühlt hat.</p>
	{:else if !has}<p class="ef-note">Noch offen. Zum Angeben antippen oder schieben.</p>
	{:else}<button type="button" class="tl-textbtn ef-clear" onclick={clear}>Wert entfernen</button>{/if}
</div>

<style>
	.effort { display: grid; gap: 4px; }
	.ef-q { font-weight: 600; min-height: 24px; }
	.ef-val { margin: 0; display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
	.ef-val b { font: var(--num-weight) var(--num-lg)/1 var(--num-font); font-variant-numeric: tabular-nums; }
	.ef-w { font-size: var(--fs-xl); font-weight: 700; color: var(--primary-ink); }
	.ef-note { margin: 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.ef-clear { justify-self: start; min-height: 44px; }
</style>
