<!--
	Schulterwert 0–10 im Abschluss der Einheit und beim Bearbeiten: eine Beschriftung mit der Skala und ein „Warum?“
	(Ebene 2). Gilt für jedes Konto; die Listen zeigen weiter nur „Schulter 2“.
-->
<script>
	import Disclosure from './Disclosure.svelte';

	let { value = $bindable(0), onchange, class: cls = '' } = $props();
</script>

<div class="shoulder {cls}">
	<label>
		<span class="sh-row"><span class="sh-lbl">Schulter (0 = keine, 10 = stark)</span><b class="sv">{value}</b></span>
		<input type="range" min="0" max="10" step="1" bind:value {onchange} />
	</label>
	<Disclosure class="sh-why" variant="info" summary="Warum?">
		<p class="sh-txt">Der Wert zeigt Veränderungen über Wochen – im Tab „Schulter“ der Auswertung und als Hinweis, wenn er steigt. Keine Diagnose.</p>
	</Disclosure>
</div>

<style>
	.shoulder { display: grid; gap: 2px; }
	label { display: grid; gap: 4px; }
	.sh-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
	.sh-lbl { font-weight: 600; min-width: 0; }
	.sv { flex: none; font: 700 var(--sv-size, 28px)/1 var(--disp); font-variant-numeric: tabular-nums; }
	input[type='range'] { accent-color: var(--primary); padding: 0; width: 100%; height: 44px; border: 0; background: transparent; }
	.sh-txt { margin: 0 0 6px; font-size: 14px; line-height: 1.45; color: var(--mute); }
</style>
