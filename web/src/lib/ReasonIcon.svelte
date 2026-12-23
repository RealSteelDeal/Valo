<script>
	// Symbol je Pausengrund (`REASONS` in breakNotes.js); ohne Grund das Pausen-Symbol
	import Thermometer from '@lucide/svelte/icons/thermometer';
	import Sun from '@lucide/svelte/icons/sun';
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Pause from '@lucide/svelte/icons/pause';

	let { id = '', class: cls = '' } = $props();
	const ICONS = { krank: Thermometer, urlaub: Sun, viel: Briefcase, anders: Ellipsis };
	const Icon = $derived(ICONS[id] || Pause);
</script>

<Icon class="tl-reason-icon {cls}" aria-hidden="true" />
