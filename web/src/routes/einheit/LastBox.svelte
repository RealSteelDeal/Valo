<script>
	import History from '@lucide/svelte/icons/rotate-ccw-clock';
	import { lastWhen, applySuggestion } from '$lib/cardio';
	import { persist } from '$lib/live.svelte.js';

	// Werte vom letzten Mal am selben Gerät (18. 12. 2026): eigene Fläche über den Feldern, links Datum und
	// Werte, rechts „Übernehmen“ (eine Zeile weniger, 30. 12. 2026). Nichts wird still übernommen.
	let { p, sug, label, id } = $props();

	function takeSuggestion() {
		applySuggestion(p, sug);
		persist();
	}
</script>

<div class="lastbox" data-last={id}>
	<div class="lb-txt">
		<span class="lb-when"><History aria-hidden="true" />{lastWhen(sug.date)}</span>
		<b class="lb-vals">{sug.text}</b>
	</div>
	<button class="tl-textbtn" aria-label="Übernehmen: Werte vom letzten Mal, {label}" onclick={takeSuggestion}>Übernehmen</button>
</div>

<style>
	.lastbox { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 10px 0 2px; padding: 4px 4px 4px 12px; border-radius: var(--radius-control); background: var(--muted); }
	.lb-txt { min-width: 0; display: grid; gap: 2px; }
	.lb-when { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.lb-when :global(svg) { width: 16px; height: 16px; flex: none; color: var(--primary-ink); }
	.lastbox .tl-textbtn { flex: none; min-height: 44px; padding: 0 8px; }
	.lb-vals { font-size: var(--fs-base); line-height: 1.3; color: var(--foreground); }
</style>
