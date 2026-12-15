<script>
	/** ex: Übung aus dem Katalog ({ name, hint, help, muscles, tracking, … }) oder null (geschlossen) */
	let { ex: current = null, onclose, onswap = null } = $props();
	import BottomSheet from './BottomSheet.svelte';
	import ExerciseInfo from './ExerciseInfo.svelte';
	import { holder } from './gesture.js';

	// Beim Ausblenden bleibt der Inhalt der zuletzt gezeigten Übung stehen.
	const keep = holder();
	const ex = $derived(keep(current));
</script>

<BottomSheet open={!!current} onclose={() => onclose?.()} title={ex?.name ?? ''}>
	<ExerciseInfo {ex} onswap={onswap && ex?.swapIt ? () => onswap(ex.swapIt) : null} />
</BottomSheet>
