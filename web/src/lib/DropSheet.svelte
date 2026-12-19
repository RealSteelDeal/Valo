<script>
	// Drop-Satz ändern: gehört zum vorherigen Arbeitssatz, kein eigener geplanter Satz, keine Pause. Felder: DropForm.
	import BottomSheet from './BottomSheet.svelte';
	import DropForm from './DropForm.svelte';

	/** view: { title, name, kg, reps, failure, label, step?, edit } (siehe DropForm); onsave({ kg, reps, failure }). */
	let { open = false, view = null, onsave, ondelete, onclose } = $props();
	let dirty = $state(false);
</script>

<BottomSheet {open} {onclose} dirty={open && dirty} title={view?.title ?? ''}>
	{#if view}
		<p class="mute">{view.name}</p>
		<DropForm {view} saveText={view.edit ? 'Speichern' : 'Erfassen'} {onsave} bind:dirty>
			{#if view.edit}<button class="danger-out" onclick={() => ondelete?.()}>Drop-Satz löschen</button>{/if}
		</DropForm>
	{/if}
</BottomSheet>

<style>
	.danger-out { color: var(--destructive-ink); background: transparent; }
	p { margin: 0; }
</style>
