<!--
	Bestätigungsdialog (Redesign R7, Designkonzept 11.8 „Bestätigungsdialog“): ersetzt `window.confirm`. Titel als Frage
	(„Änderungen verwerfen?“), ein Satz zur Folge, optional eine Liste, die Hauptaktion als Verb („Verwerfen“) und
	„Abbrechen“. `danger` (Vorgabe): Hauptaktion im Gefahr-Stil, beim Öffnen steht der Fokus auf „Abbrechen“ (nie auf der
	zerstörenden Aktion; keine Tastatur, weil kein Feld). Escape, Hintergrund und Ziehen schließen wie jedes Sheet; kein ×
	im Kopf (L-Z22: Rückfragen bleiben mit „Abbrechen“ neben der Aktion). Muster M-14: confirmLabel wiederholt Verb und
	Objekt der Frage („Einheit löschen“), nie „Ja, …“; `confirmLabel` hat deshalb keine Vorgabe (`vereinheitlichen.test.js`:
	jede Rückfrage nennt ihn, mindestens zwei Wörter; zu „… verwerfen?“ heißt der Gegenknopf „Weiter bearbeiten“). Ungespeicherte Eingaben in einem
	Sheet fragt BottomSheet selbst (dirty), nicht über ein ConfirmSheet darüber.
	Der Inhalt bleibt beim Ausblenden stehen (`holder`), damit nichts wechselt, während das Sheet hinausgleitet.
-->
<script>
	import { tick } from 'svelte';
	import BottomSheet from './BottomSheet.svelte';
	import { holder } from './gesture.js';

	let {
		open = false, title = '', text = '', items = [], confirmLabel, cancelLabel = 'Abbrechen',
		danger = true, busy = false, onconfirm, onclose, children = undefined, class: cls = ''
	} = $props();
	const keep = holder();
	const view = $derived(keep(open ? { title, text, items, confirmLabel, cancelLabel, danger } : null));
	let cancelBtn = $state(null);

	$effect(() => {
		if (!open || !danger) return;
		// nach dem Öffnen (BottomSheet setzt den Fokus erst auf das Sheet selbst)
		tick().then(() => requestAnimationFrame(() => cancelBtn?.focus({ preventScroll: true })));
	});
</script>

<BottomSheet {open} {onclose} close={false} title={view?.title || title} class="tl-confirm {cls}">
	{#if view}
		{#if view.text}<p class="tl-confirm-text">{view.text}</p>{/if}
		{#if view.items?.length}
			<ul class="tl-confirm-list">{#each view.items as it, i (i)}<li>{it}</li>{/each}</ul>
		{/if}
		{@render children?.()}
		<button class={view.danger ? 'danger' : 'primary'} disabled={busy} onclick={() => onconfirm?.()} data-confirm>{view.confirmLabel}</button>
		<button class="secondary" bind:this={cancelBtn} onclick={() => onclose?.()} data-cancel>{view.cancelLabel}</button>
	{/if}
</BottomSheet>

<style>
	.tl-confirm-text { margin: 0; font-size: var(--fs-lg); line-height: 1.45; }
	.tl-confirm-list { margin: 0; padding-left: 20px; display: grid; gap: 4px; }
</style>
