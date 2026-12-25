<script>
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Check from '@lucide/svelte/icons/check';

	// L-E08: Tipp auf einen späteren als den nächsten Satz fragt erst nach (Variante A, Bestätigungs-Sheet)
	let { open, view, ontake, onclose } = $props();
</script>

<BottomSheet {open} {onclose} title={view ? `Sätze\u00a0${view.from + 1} ${view.i - view.from === 1 ? 'und' : 'bis'}\u00a0${view.i + 1} erfassen?` : ''}>
	{#if view?.plan}
		<!-- Sollwerte je Satz: verschiedene Sätze wie geplant, wahlweise alle gleich (Lukas 18. 12. 2026) -->
		<ul class="skipplan">
			{#each view.plan as t, k (k)}<li><Check aria-hidden="true" />Satz {view.from + k + 1} · {t}</li>{/each}
		</ul>
		<button class="primary" onclick={() => ontake(view.i, 'plan')}>{view.i - view.from + 1} Sätze wie geplant erfassen</button>
		<button onclick={() => ontake(view.i, true)}>Alle mit {view.text}</button>
		<button onclick={() => ontake(view.from, true)}>Nur Satz {view.from + 1}</button>
	{:else if view}
		<p class="skipval">je {view.text}</p>
		<button class="primary" onclick={() => ontake(view.i, true)}>{view.i - view.from + 1} Sätze erfassen</button>
		<button onclick={() => ontake(view.from, true)}>Nur Satz {view.from + 1}</button>
	{/if}
</BottomSheet>

<style>
	.skipplan { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 6px; font-size: var(--fs-base); font-variant-numeric: tabular-nums; }
	.skipplan li { display: flex; align-items: center; gap: 8px; }
	.skipval { margin: 0 0 12px; font-size: var(--fs-lg); font-variant-numeric: tabular-nums; }
	.skipplan :global(svg) { width: 16px; height: 16px; color: var(--muted-foreground); }
</style>
