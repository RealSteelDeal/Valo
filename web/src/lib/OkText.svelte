<script>
	import Check from '@lucide/svelte/icons/check';

	// Erfolgsmeldung mit Lucide-Häkchen (keine Text-Glyphe). `saved` (D8 b, Speicherbestätigung): Erscheint die Meldung
	// bzw. wechselt ihr Text, zeichnet sich das Häkchen (260 ms) und ein Ring in --success leuchtet einmal (900 ms);
	// reduziert nur ein kurzer Schein, das Häkchen steht sofort. Ohne `saved` (z. B. „Erledigt“ auf Start) ruhig.
	let { text = '', ok = false, saved = false } = $props();
</script>

{#if ok && text}
	{#if saved}
		{#key text}<span class="tl-ok-mark tl-ok-run tl-draw ok-wrap"><Check class="ok-icon" aria-hidden="true" /></span>{/key}
	{:else}
		<Check class="ok-icon" aria-hidden="true" />
	{/if}
{/if}{text}

<style>
	:global(.ok-icon) { width: 16px; height: 16px; vertical-align: -3px; margin-right: 4px; color: var(--success-ink); }
	.ok-wrap { vertical-align: -3px; margin-right: 4px; }
	.ok-wrap :global(.ok-icon) { vertical-align: top; margin-right: 0; }
</style>
