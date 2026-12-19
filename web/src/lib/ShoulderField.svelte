<!--
	Schulterwert 0–10 im Abschluss der Einheit und beim Bearbeiten: eine Beschriftung mit der Skala, direkt dahinter
	der Info-Knopf (Verschlanken N10) mit einer Blase unter der Zeile (kurze Erklärung ohne Daten und Quelle). Seit 19. 12. 2026
	nur mit Schulter-Einschränkung im Profil oder vorhandenem Wert (`asksShoulder`, Aufrufer); die Listen zeigen weiter nur „Schulter 2“. Seit 19. 12. 2026 ein Regler (`ScaleSlider`, Lukas, Variante B;
	vorher Knopfraster L-E16). Startet leer (null = nicht angegeben, UX-Prüfung E2), der Regler zeigt dann einen
	gestrichelten Griff; „Wert entfernen“ setzt wieder auf leer.
-->
<script>
	import InfoButton from './InfoButton.svelte';
	import ScaleSlider from './ScaleSlider.svelte';

	let { value = $bindable(null), onchange, class: cls = '' } = $props();
	const unset = $derived(value == null);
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
	<ScaleSlider bind:value min={0} max={10} label="Schulter (0 = keine, 10 = stark)" valueText={(v) => `Schulter ${v}`} ends={['0 keine', '10 stark']} {onchange} />
	{#if unset}<small class="sh-hint">Noch offen. Zum Angeben antippen oder schieben.</small>
	{:else}<button type="button" class="tl-textbtn sh-clear" onclick={clear}>Wert entfernen</button>{/if}
</div>

<style>
	.shoulder { display: grid; gap: 4px; }
	.sh-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 44px; }
	.sh-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
	.sh-lbl { font-weight: 600; min-width: 0; }
	.sh-hint { color: var(--muted-foreground); font-size: var(--fs-sm); }
	.sh-clear { justify-self: start; min-height: 44px; }
</style>
