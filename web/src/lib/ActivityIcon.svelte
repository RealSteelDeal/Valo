<script>
	// Piktogramm einer Cardio-Aktivität (Zuordnung in activityIcons.js): eigene Zeichnung oder Lucide-Icon, Linien in
	// der Textfarbe. Dekorativ (aria-hidden): Die Aktivität steht immer als Text daneben bzw. im Namen der Fläche.
	import { iconOf, PICTOGRAMS } from './activityIcons.js';
	import Bike from '@lucide/svelte/icons/person-cycling';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';

	/** key: Aktivität (cardio_logs.device, '' = keine Vorgabe); class: Größe über CSS (width/height) */
	let { key = '', class: cls = '' } = $props();

	const LUCIDE = { 'person-cycling': Bike, 'heart-pulse': HeartPulse, 'rotate-ccw': RotateCcw };
	const name = $derived(iconOf(key));
	const Lucide = $derived(name.startsWith('lucide:') ? LUCIDE[name.slice(7)] : null);
	const nodes = $derived(Lucide ? [] : PICTOGRAMS[name] || []);
</script>

{#if Lucide}
	<Lucide class="act-ico {cls}" aria-hidden="true" data-icon={name} />
{:else}
	<svg class="act-ico {cls}" data-icon={name} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
		{#each nodes as [tag, attrs], i (i)}
			{#if tag === 'circle'}<circle {...attrs} />{:else}<path {...attrs} />{/if}
		{/each}
	</svg>
{/if}
