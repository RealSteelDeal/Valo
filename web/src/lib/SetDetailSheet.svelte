<script>
	// Satzart und Reserve eines Satzes beim Bearbeiten: Arbeitssatz | Aufwärmen | Drop, „Bis Muskelversagen“
	// (nicht bei Aufwärmen) und RIR (nur Arbeitssatz, nicht bei Zeit). Jede Änderung gilt sofort im Formular;
	// gespeichert wird mit „Änderungen speichern“ bzw. „Einheit speichern“.
	import BottomSheet from './BottomSheet.svelte';
	import RirPicker from './RirPicker.svelte';
	import Segment from '$lib/Segment.svelte';
	import SettingRow from '$lib/SettingRow.svelte';

	/**
	 * view: { title, name, tracking } (bleibt beim Ausblenden stehen), set: { type, failure, rpe } des Formulars,
	 * onchange({ type, failure, rpe }): neue Werte des Satzes.
	 */
	let { open = false, view = null, set = null, onchange, onclose } = $props();

	const TYPES = [{ key: '', label: 'Arbeitssatz' }, { key: 'warmup', label: 'Aufwärmen' }, { key: 'drop', label: 'Drop' }];
	const type = $derived(set?.type || '');

	// Aufwärmsatz: nie Versagen, ohne Reserve. Drop: Versagen möglich, Reserve nicht.
	function setType(t) {
		if (!set) return;
		const failure = t !== 'warmup' && !!set.failure;
		onchange?.({ type: t, failure, rpe: t ? 0 : failure ? 10 : Number(set.rpe) || 0 });
	}
	function setFailure(on) {
		onchange?.({ type, failure: on, rpe: type ? 0 : on ? 10 : 0 });
	}
</script>

<BottomSheet {open} {onclose} title={view?.title ?? ''} class="setsheet">
	{#if view && set}
		<div class="field">
			<span class="lbl" id="setsheet-type">Art</span>
			<Segment class="seg3" options={TYPES} value={type} labelledby="setsheet-type" onchange={(t) => setType(t)} />
		</div>
		{#if type === 'warmup'}
			<p class="mute">Zählt nicht zu Sätzen, Bestwerten und Volumen.</p>
		{:else}
			<SettingRow class="tgl" title="Bis Muskelversagen" checked={!!set.failure} onchange={(e) => setFailure(e.currentTarget.checked)} />
			{#if type === 'drop'}<p class="mute">Gehört zum Arbeitssatz davor und zählt nur zum Volumen.</p>{/if}
		{/if}
		{#if !type && view.tracking !== 'time'}
			<RirPicker title="Wdh in Reserve?" label="Wiederholungen in Reserve, {view.title}" rpe={set.rpe} failure={set.failure} withFailure={false} onpick={(v) => onchange?.({ type, ...v })} />
		{/if}
		<button class="primary" onclick={() => onclose?.()}>Fertig</button>
	{/if}
</BottomSheet>

<style>
	.field { display: grid; gap: 6px; }
	.lbl { font-size: var(--fs-xs); color: var(--mute); font-weight: 600; text-transform: uppercase; letter-spacing: .05em; }
	p { margin: 0; font-size: var(--fs-md); }
</style>
