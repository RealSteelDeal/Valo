<!--
	Rückfrage als Schritt im selben Sheet (Prüfung 23. 12. 2026, U-116): sieht aus wie `ConfirmSheet`, wenn das Sheet
	schon offen ist (Routine, Foto, Körper-Eintrag löschen). Die Frage steht im Titel des Sheets bzw. als `question`
	über dem Satz; ein Satz zur Folge, gefüllter Gefahr-Knopf mit Verb und Gegenstand (M-14), darunter „Abbrechen“ als
	Rahmenknopf. Der Fokus steht beim Erscheinen auf „Abbrechen“, nie auf der zerstörenden Aktion.
-->
<script>
	import { onMount } from 'svelte';

	let { question = '', text = '', label, cancelLabel = 'Abbrechen', busy = false, onconfirm, oncancel, children = undefined, id = 'sheetask-q' } = $props();
	let cancelBtn = $state(null);
	onMount(() => cancelBtn?.focus({ preventScroll: true }));
</script>

<div class="tl-sheetask" role="group" aria-labelledby={question ? id : undefined} data-sheet-ask>
	{#if question}<p class="tl-sheetask-q" {id}>{question}</p>{/if}
	{#if text}<p class="tl-sheetask-text">{text}</p>{/if}
	{@render children?.()}
	<button type="button" class="danger" disabled={busy} onclick={() => onconfirm?.()} data-confirm>{label}</button>
	<button type="button" class="secondary" bind:this={cancelBtn} onclick={() => oncancel?.()} data-cancel>{cancelLabel}</button>
</div>

<style>
	.tl-sheetask { display: grid; gap: 10px; }
	.tl-sheetask-q { margin: 0; font-weight: 600; font-size: var(--fs-lg); }
	.tl-sheetask-text { margin: 0; font-size: var(--fs-lg); line-height: 1.45; }
</style>
