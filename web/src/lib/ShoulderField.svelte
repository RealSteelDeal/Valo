<!--
	Schulterwert 0–10 im Abschluss der Einheit und beim Bearbeiten: eine Beschriftung mit der Skala, direkt dahinter
	der Info-Knopf (Verschlanken N10) mit einer Blase unter der Zeile (kurze Erklärung ohne Daten und Quelle). Gilt für
	jedes Konto; die Listen zeigen weiter nur „Schulter 2“. Die Beschriftung zeigt per for auf den Regler, damit der
	Knopf nicht im label steckt. Startet leer (null = nicht angegeben, UX-Prüfung E2): erst die erste Berührung des
	Reglers setzt einen Wert, auch 0 ganz links.
-->
<script>
	import InfoButton from './InfoButton.svelte';

	let { value = $bindable(null), onchange, class: cls = '' } = $props();
	const unset = $derived(value == null);
	// Ein Tipp auf die Position des Startwerts löst kein input aus: dann gilt der Wert, auf dem der Regler steht.
	function claim(e) {
		if (value != null) return;
		value = Number(e.currentTarget.value);
		onchange?.();
	}
	const uid = $props.id();
	let info = $state(false);
</script>

<div class="shoulder {cls}">
	<div class="sh-row">
		<span class="sh-head">
			<label class="sh-lbl" for="{uid}-range">Schulter (0 = keine, 10 = stark)</label>
			<InfoButton label="Warum: Schulter" controls="{uid}-why" bind:open={info} />
		</span>
		<b class="sv" class:unset aria-hidden="true">{unset ? '–' : value}</b>
	</div>
	{#if info}
		<p class="tl-bubble sh-txt" id="{uid}-why">Der Wert zeigt Veränderungen über Wochen – im Verlauf unter „Schulter“ und als Hinweis, wenn er steigt. Keine Diagnose.</p>
	{/if}
	<input
		id="{uid}-range"
		type="range"
		min="0"
		max="10"
		step="1"
		class:unset
		aria-valuetext={unset ? 'nicht angegeben' : undefined}
		bind:value={() => value ?? 0, (v) => (value = Number(v))}
		{onchange}
		onpointerdown={claim}
		onkeydown={claim}
	/>
	{#if unset}<small class="sh-hint">Noch nicht angegeben. Tipp auf die Skala.</small>{/if}
</div>

<style>
	.shoulder { display: grid; gap: 4px; }
	.sh-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 44px; }
	.sh-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
	.sh-lbl { font-weight: 600; min-width: 0; }
	.sv { flex: none; font: 700 var(--sv-size, 28px)/1 var(--disp); font-variant-numeric: tabular-nums; }
	.sv.unset { color: var(--mute); }
	.sh-hint { color: var(--mute); font-size: var(--fs-sm); }
	input[type='range'].unset { opacity: 0.5; }
	input[type='range'] { accent-color: var(--primary); padding: 0; width: 100%; height: 44px; border: 0; background: transparent; }
</style>
