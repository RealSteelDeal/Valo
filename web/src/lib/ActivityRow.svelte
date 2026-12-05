<script>
	import KindIcon from './KindIcon.svelte';
	import { Badge } from './components/ui/badge';
	import { activityLabel, activityLine, activityWhen } from './activity.js';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	// Listenzeile einer Aktivität außerhalb des Studios (Körper-Tab, /einheiten): Titel = Art, darunter Tag und
	// Uhrzeit, Dauer · Intensität · Strecke, Badge „außerhalb“ und ggf. „noch nicht hochgeladen“.
	let { a, href } = $props();
</script>

<a class="arow" {href}>
	<KindIcon kind="outside" type={a.type} size="sm" />
	<span class="what">
		<span class="top"><b>{activityLabel(a.type)}</b><small class="when">{activityWhen(a.started)}</small></span>
		<small>{activityLine(a)}</small>
		<span class="badges">
			<Badge variant="secondary" class="h-6 w-fit gap-1"><MapPin aria-hidden="true" />außerhalb</Badge>
			{#if a.pending}<Badge variant="secondary" class="h-6 w-fit gap-1"><CloudUpload aria-hidden="true" />noch nicht hochgeladen</Badge>{/if}
		</span>
	</span>
	<ChevronRight class="chev" aria-hidden="true" />
</a>

<style>
	.arow { -webkit-touch-callout: none; display: flex; gap: 12px; align-items: center; padding: 12px 14px; min-height: 64px; color: var(--ink); text-decoration: none; }
	.arow:active { background: var(--soft); }
	.what { flex: 1; display: grid; gap: 1px; line-height: 1.35; min-width: 0; }
	.top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; column-gap: 8px; }
	.what b { font-size: 16px; }
	.what small { font-size: 13px; color: var(--mute); }
	.when { white-space: nowrap; flex: none; }
	.badges { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
	.arow :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
</style>
