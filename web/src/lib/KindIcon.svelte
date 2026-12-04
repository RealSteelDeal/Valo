<script>
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';

	let { kind, size = 'md' } = $props();
	const Icon = $derived(kind === 'kraft' ? Dumbbell : HeartPulse);
</script>

<span class="ico {size}" data-kind={kind} aria-hidden="true"><Icon /></span>

<style>
	.ico { width: 48px; height: 48px; flex: none; border-radius: calc(var(--card-radius) * 0.9); display: grid; place-items: center; background: var(--kind-bg); color: var(--kind-fg); }
	.ico[data-kind='ausdauer'] { background: var(--kind-ausdauer-bg); color: var(--kind-ausdauer-fg); }
	.ico :global(svg) { width: 24px; height: 24px; }
	.sm { width: 40px; height: 40px; }
	.sm :global(svg) { width: 20px; height: 20px; }
</style>
