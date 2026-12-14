<script>
	// „Mehr“ zu einer Übung der Einheit: Hilfe, Verlauf, Scheiben, Gewichtsschritt (aus +page.svelte gelöst, Prüfung B4)
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Info from '@lucide/svelte/icons/info';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Disc from '@lucide/svelte/icons/disc';
	import Weight from '@lucide/svelte/icons/weight';

	/** view: Übung ({ key, name, hint }); plates/step: Einträge Scheibenrechner bzw. kleinster Gewichtsschritt */
	let { open = false, view = null, note = '', plates = false, step = false, onhelp, onhistory, onclose } = $props();
</script>

<BottomSheet {open} {onclose} title={view?.name ?? ''}>
	{#if view}
		{#if view.hint}<p class="mute">{view.hint}</p>{/if}
		{#if note}<p class="mnote"><NotebookPen aria-hidden="true" />{note}</p>{/if}
		<div class="morelist">
			<button class="secondary" aria-label="Hilfe zur Übung: {view.name}" onclick={onhelp}><Info aria-hidden="true" />Hilfe zur Übung</button>
			<button class="secondary" aria-label="Verlauf und Notiz zu {view.name}" onclick={() => onhistory('')}><NotebookPen aria-hidden="true" />Verlauf und Notiz</button>
			{#if plates}
				<button class="secondary" onclick={() => onhistory('platesec')}><Disc aria-hidden="true" />Scheibenrechner</button>
			{/if}
			{#if step}
				<button class="secondary" onclick={() => onhistory('stepsec')}><Weight aria-hidden="true" />Kleinster Gewichtsschritt</button>
			{/if}
		</div>
		<button class="tl-textbtn mclose" onclick={onclose}>Schließen</button>
	{/if}
</BottomSheet>

<style>
	.mnote { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
	.mnote :global(svg) { width: 14px; height: 14px; vertical-align: -2px; margin-right: 4px; }
	.morelist { display: grid; gap: 8px; }
	.morelist button { justify-content: flex-start; gap: 10px; text-align: left; }
	.morelist button :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	.mclose { justify-self: center; }
</style>
