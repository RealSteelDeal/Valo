<script>
	/** ex: Übung aus dem Katalog ({ name, hint, help, muscles, tracking, … }) oder null (geschlossen) */
	let { ex: current = null, onclose, onswap = null } = $props();
	import X from '@lucide/svelte/icons/x';
	import BottomSheet from './BottomSheet.svelte';
	import ExerciseInfo from './ExerciseInfo.svelte';
	import { holder } from './gesture.js';

	// Beim Ausblenden bleibt der Inhalt der zuletzt gezeigten Übung stehen.
	const keep = holder();
	const ex = $derived(keep(current));
</script>

<BottomSheet open={!!current} onclose={() => onclose?.()} title={ex?.name ?? ''}>
	{#snippet head()}
		<button class="close" aria-label="Hilfe schließen" onclick={() => onclose?.()}><X /></button>
	{/snippet}
	<ExerciseInfo {ex} onswap={onswap && ex?.swapIt ? () => onswap(ex.swapIt) : null} />
</BottomSheet>

<style>
	.close { width: 44px; flex: none; padding: 0; border-radius: 50%; background: var(--soft); border: 0; }
	.close :global(svg) { width: 20px; height: 20px; }
</style>
