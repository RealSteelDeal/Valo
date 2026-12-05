<!--
	Schulterwert 0–10 im Abschluss der Einheit und beim Bearbeiten: eine Beschriftung mit der Skala, direkt dahinter
	der Info-Knopf (Verschlanken N10) mit einer Blase unter der Zeile (kurze Erklärung ohne Daten und Quelle). Gilt für
	jedes Konto; die Listen zeigen weiter nur „Schulter 2“. Die Beschriftung zeigt per for auf den Regler, damit der
	Knopf nicht im label steckt.
-->
<script>
	import InfoButton from './InfoButton.svelte';

	let { value = $bindable(0), onchange, class: cls = '' } = $props();
	const uid = $props.id();
	let info = $state(false);
</script>

<div class="shoulder {cls}">
	<div class="sh-row">
		<span class="sh-head">
			<label class="sh-lbl" for="{uid}-range">Schulter (0 = keine, 10 = stark)</label>
			<InfoButton label="Warum: Schulter" controls="{uid}-why" bind:open={info} />
		</span>
		<b class="sv" aria-hidden="true">{value}</b>
	</div>
	{#if info}
		<p class="tl-bubble sh-txt" id="{uid}-why">Der Wert zeigt Veränderungen über Wochen – im Tab „Schulter“ der Auswertung und als Hinweis, wenn er steigt. Keine Diagnose.</p>
	{/if}
	<input id="{uid}-range" type="range" min="0" max="10" step="1" bind:value {onchange} />
</div>

<style>
	.shoulder { display: grid; gap: 4px; }
	.sh-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 44px; }
	.sh-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
	.sh-lbl { font-weight: 600; min-width: 0; }
	.sv { flex: none; font: 700 var(--sv-size, 28px)/1 var(--disp); font-variant-numeric: tabular-nums; }
	input[type='range'] { accent-color: var(--primary); padding: 0; width: 100%; height: 44px; border: 0; background: transparent; }
</style>
