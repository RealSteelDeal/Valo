<script>
	import { routineLabel } from '$lib/routineName.js';
	import { volumeRows, asWeek } from '$lib/volume';
	import LockedNote from '$lib/LockedNote.svelte';
	import VolumeTable from '$lib/VolumeTable.svelte';
	import CheckItems from '$lib/CheckItems.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { useEditor } from './context.js';

	// Sheet „Sätze je Muskelgruppe“ dieser Routine mit Hinweisen.
	const ed = useEditor();
	const { openWhy } = ed;
	const form = $derived(ed.form);
	const coachLocked = $derived(ed.coachLocked);
	const volOpen = $derived(ed.volOpen);
	const vol = $derived(ed.vol);
	const volChecks = $derived(ed.volChecks);
</script>

<BottomSheet open={volOpen} onclose={() => (ed.volOpen = false)} title={`Sätze je Muskelgruppe: ${routineLabel(form?.name || 'Routine').replace(/ · /g, '\u00a0· ')}`}>
	{#if vol || volChecks.length}
		<div class="volsheet">
			{#if vol}<VolumeTable rows={volumeRows({ soll: asWeek(vol) })} cols={['soll']} labels={{ name: 'Muskelgruppe', soll: 'Diese Routine' }} />{/if}
			{#if coachLocked}<LockedNote text="Hinweise zu deinen Einschränkungen (Meiden, mit dem Behandlungsteam klären) fehlen: Dein Trainingsprofil ist verschlüsselt und auf diesem Gerät noch gesperrt." />{/if}
			{#if volChecks.length}<CheckItems items={volChecks} onwhy={openWhy} />{/if}
			<p class="mute">Für die ganze Woche: Plan-Check im Tab „Plan“.</p>
		</div>
	{/if}
</BottomSheet>

<style>
	.volsheet { display: grid; gap: 12px; }
	.volsheet .mute { margin: 0; }
</style>
