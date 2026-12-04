<script>
	// Hinweis unten am Bildschirm, optional mit „Rückgängig“. Statt Rückfragen: erst handeln, dann
	// 5 s die Möglichkeit, es zurückzunehmen. Ein neuer Hinweis ersetzt den alten (toaster()).
	import { fly, fade } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';

	/** toast: { text, undo? } | null; up: über ein Panel am unteren Rand angehoben; bottom: Abstand in px über dem Safe-Area-Rand. */
	let { toast = null, up = false, bottom = 84, onundo } = $props();
</script>

{#if toast}
	<div class="toast" class:up role="status" data-undo-toast style:--toast-bottom="{bottom}px" in:fly={{ y: 16, duration: prefersReducedMotion.current ? 0 : 200, easing: quintOut }} out:fade={{ duration: 150 }}>
		<span>{toast.text}</span>
		{#if toast.undo}<button onclick={() => onundo?.()}>Rückgängig</button>{/if}
	</div>
{/if}

<style>
	.toast {
		position: fixed; left: 16px; right: 16px; bottom: calc(var(--toast-bottom) + env(safe-area-inset-bottom)); z-index: 60;
		max-width: 560px; margin: 0 auto;
		display: flex; align-items: center; gap: 12px; padding: 8px 8px 8px 14px; border-radius: var(--card-radius);
		background: var(--ink); color: var(--bg); box-shadow: 0 8px 24px var(--shadow-strong); font-size: 15px;
		transition: translate 200ms var(--ease-out);
		/* Ein offenes Sheet (bits-ui Dialog) setzt am body pointer-events: none; „Rückgängig“ muss trotzdem gehen. */
		pointer-events: auto;
	}
	/* über dem Pausen-Panel der Einheit, gleiche Bewegung wie das Panel (222 − 84 px) */
	.toast.up { translate: 0 -138px; transition-duration: 300ms; transition-timing-function: var(--ease-sheet); }
	.toast span { flex: 1; min-width: 0; }
	.toast button { flex: none; background: transparent; color: var(--bg); border: 0; font-weight: 700; min-height: 44px; text-decoration: underline; text-underline-offset: 3px; }
	@media (prefers-reduced-motion: reduce) {
		.toast, .toast.up { transition: none; }
	}
</style>
