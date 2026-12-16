<script>
	/**
	 * ex: Übung aus dem Katalog ({ name, hint, help, muscles, tracking, … }) oder null (geschlossen);
	 * history: bekannte Einheiten für die Zeile „Zuletzt …“ (L-N01, nur Katalog und Routinen-Editor)
	 */
	let { ex: current = null, onclose, onswap = null, history = null, onnav = null } = $props();
	import ExerciseLastLine from './ExerciseLastLine.svelte';
	import BottomSheet from './BottomSheet.svelte';
	import ExerciseInfo from './ExerciseInfo.svelte';
	import { holder } from './gesture.js';

	// Beim Ausblenden bleibt der Inhalt der zuletzt gezeigten Übung stehen.
	const keep = holder();
	const ex = $derived(keep(current));
</script>

<BottomSheet open={!!current} onclose={() => onclose?.()} title={ex?.name ?? ''}>
	{#if history && ex}<div class="exlast"><ExerciseLastLine {ex} {history} {onnav} /></div>{/if}
	<ExerciseInfo {ex} onswap={onswap && ex?.swapIt ? () => onswap(ex.swapIt) : null} />
</BottomSheet>

<style>
	.exlast { margin-bottom: 12px; }
</style>
