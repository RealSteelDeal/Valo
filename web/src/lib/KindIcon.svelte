<script>
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';

	let { kind, size = 'md' } = $props();
	const Icon = $derived(kind === 'kraft' ? Dumbbell : HeartPulse);
</script>

<span class="ico {size}" data-kind={kind} aria-hidden="true"><Icon /></span>

<style>
	.ico { width: 48px; height: 48px; flex: none; border-radius: 14px; display: grid; place-items: center; background: color-mix(in oklch, var(--acc) 16%, transparent); color: var(--acc); }
	.ico[data-kind='ausdauer'] { background: color-mix(in oklch, var(--c-z2) 18%, transparent); color: var(--c-z2); }
	.ico :global(svg) { width: 24px; height: 24px; }
	.sm { width: 40px; height: 40px; border-radius: 12px; }
	.sm :global(svg) { width: 20px; height: 20px; }
</style>
