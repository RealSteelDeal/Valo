<script>
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import { ACTIVITY_ICONS } from './activityTypeIcons.js';

	// Kraft: Hantel, Ausdauer: Puls. `outside` = Aktivität außerhalb des Studios: Icon der Art (`type`) auf
	// --kind-outside-bg (Studio/Puls --muted, Klar ohne Kachel; Konzept koerper-p4.md 3.1.3; nicht --info, das steht für Ausdauertage).
	let { kind, type = '', size = 'md' } = $props();
	const Icon = $derived(kind === 'outside' ? (ACTIVITY_ICONS[type] ?? ACTIVITY_ICONS.sonstiges) : kind === 'kraft' ? Dumbbell : HeartPulse);
</script>

<span class="ico {size}" data-kind={kind} aria-hidden="true"><Icon /></span>

<style>
	.ico { width: 48px; height: 48px; flex: none; border-radius: calc(var(--radius) * 0.9); display: grid; place-items: center; background: var(--kind-bg); color: var(--kind-fg); }
	.ico[data-kind='ausdauer'] { background: var(--kind-ausdauer-bg); color: var(--kind-ausdauer-fg); }
	.ico[data-kind='outside'] { background: var(--kind-outside-bg); color: var(--kind-outside-fg); }
	.ico :global(svg) { width: 24px; height: 24px; }
	.sm { width: 40px; height: 40px; }
	.sm :global(svg) { width: 20px; height: 20px; }
	/* Wochenleiste auf /plan: runder Tag, 36 px */
	.xs { width: 36px; height: 36px; border-radius: 50%; }
	.xs :global(svg) { width: 18px; height: 18px; }
</style>
