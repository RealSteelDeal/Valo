<script>
	import KindIcon from './KindIcon.svelte';
	import { Badge } from './components/ui/badge';
	import { activityLabel, activityLine, activityWhen } from './activity.js';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleAlert from '@lucide/svelte/icons/circle-exclamation-point';

	// Listenzeile einer sonstigen Aktivität (außerhalb des Studios) (Körper-Tab, /einheiten): Titel = Art, darunter Tag und
	// Uhrzeit, Dauer · Intensität · Strecke, Badge „sonstige“ und ggf. „noch nicht hochgeladen“. Hat der Server einen
	// wartenden Eintrag abgewiesen (`error`), steht statt dessen „Nicht hochgeladen – bitte prüfen“: Ändern oder Löschen hilft.
	// tag: Badge „sonstige“ nur in gemischten Listen (Einheiten), nicht unter der Überschrift „Sonstige Aktivitäten“ (V25)
	let { a, href, tag = true } = $props();
</script>

<a class="arow" {href}>
	<KindIcon kind="outside" type={a.type} size="sm" />
	<span class="what">
		<span class="top"><b>{activityLabel(a.type)}</b><small class="when">{activityWhen(a.started)}</small></span>
		<small>{activityLine(a)}</small>
		{#if tag || (a.pending && !a.error)}<span class="badges">
			{#if tag}<Badge variant="secondary" class="h-6 w-fit">sonstige</Badge>{/if}
			{#if a.pending && !a.error}<Badge variant="secondary" class="h-6 w-fit gap-1"><CloudUpload aria-hidden="true" />noch nicht hochgeladen</Badge>{/if}
		</span>{/if}
		{#if a.pending && a.error}<small class="rejected"><CircleAlert aria-hidden="true" />Nicht hochgeladen – bitte prüfen</small>{/if}
	</span>
	<ChevronRight class="chev" aria-hidden="true" />
</a>

<style>
	.arow { -webkit-touch-callout: none; display: flex; gap: 12px; align-items: center; padding: 10px var(--card-pad); min-height: var(--row-min-sub); color: var(--foreground); text-decoration: none; }
	.arow:active { background: var(--muted); }
	.what { flex: 1; display: grid; gap: 1px; line-height: 1.35; min-width: 0; }
	/* wie SessionList: Datum immer rechts (G-W22) */
	.top { display: flex; justify-content: space-between; align-items: baseline; column-gap: 8px; }
	.top b { min-width: 0; overflow-wrap: anywhere; }
	.what b { font-size: var(--fs-lg); }
	.what small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.when { white-space: nowrap; flex: none; }
	.badges { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
	.what .rejected { display: flex; align-items: center; gap: 4px; margin-top: 4px; color: var(--destructive-ink); font-weight: 600; }
	.rejected :global(svg) { width: 16px; height: 16px; flex: none; }
	.arow :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
</style>
