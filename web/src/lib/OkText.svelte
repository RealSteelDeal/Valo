<script>
	import Check from '@lucide/svelte/icons/check';
	let { text = '', ok = false } = $props();
</script>

{#if ok && text}<Check class="ok-icon" aria-hidden="true" />{/if}{text}

<style>
	:global(.ok-icon) { width: 16px; height: 16px; vertical-align: -3px; margin-right: 4px; color: var(--success-ink); }
</style>
