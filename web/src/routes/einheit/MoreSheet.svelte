<script>
	// „Mehr“ zu einer Übung der Einheit: Hilfe, Verlauf, Scheiben, Gewichtsschritt (aus +page.svelte gelöst, Prüfung B4)
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Info from '@lucide/svelte/icons/info';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Disc from '@lucide/svelte/icons/disc';
	import Weight from '@lucide/svelte/icons/weight';

	/** view: Übung ({ key, name, hint }); plates/step: Einträge Scheibenrechner bzw. kleinster Gewichtsschritt */
	let { open = false, view = null, note = '', noteLocked = false, plates = false, step = false, onhelp, onhistory, onnote, onclose } = $props();
	// L-E25: Notiz oben im Sheet, speichert beim Schließen (Ausnahme von „Änderungen verwerfen?“, M-05)
	let draft = $state('');
	let wasOpen = false;
	$effect(() => {
		if (open && !wasOpen) draft = note || '';
		wasOpen = open;
	});
	function close() {
		if (!noteLocked && draft !== (note || '')) onnote?.(draft);
		onclose();
	}
	function leave(fn) {
		if (!noteLocked && draft !== (note || '')) onnote?.(draft);
		fn();
	}
</script>

<BottomSheet {open} onclose={close} title={view?.name ?? ''}>
	{#if view}
		{#if view.hint}<p class="mute">{view.hint}</p>{/if}
		{#if noteLocked}{#if note}<p class="mnote"><NotebookPen aria-hidden="true" />{note}</p>{/if}
		{:else}<label class="mfield">Notiz zu {view.name}<textarea rows="2" bind:value={draft} maxlength="500"></textarea></label>{/if}
		<div class="morelist">
			<button class="secondary" aria-label="Hilfe zur Übung: {view.name}" onclick={() => leave(onhelp)}><Info aria-hidden="true" />Hilfe zur Übung</button>
			<button class="secondary" aria-label="Verlauf und Notiz zu {view.name}" onclick={() => leave(() => onhistory(''))}><NotebookPen aria-hidden="true" />Verlauf und Notiz</button>
			{#if plates}
				<button class="secondary" onclick={() => leave(() => onhistory('platesec'))}><Disc aria-hidden="true" />Scheibenrechner</button>
			{/if}
			{#if step}
				<button class="secondary" onclick={() => leave(() => onhistory('stepsec'))}><Weight aria-hidden="true" />Kleinster Gewichtsschritt</button>
			{/if}
		</div>
	{/if}
</BottomSheet>

<style>
	.mnote { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
	.mnote :global(svg) { width: 14px; height: 14px; vertical-align: -2px; margin-right: 4px; }
	.morelist { display: grid; gap: 8px; }
	.mfield { display: grid; gap: 4px; font-size: var(--fs-md); color: var(--mute); }
	.mfield textarea { color: var(--ink); }
	.morelist button { justify-content: flex-start; gap: 10px; text-align: left; }
	.morelist button :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
</style>
