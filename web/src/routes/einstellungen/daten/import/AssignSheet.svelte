<!--
	Eine Übung der Datei zuordnen („Einheiten übernehmen“): bis zu drei Vorschläge, bei Einträgen nur mit Dauer oder
	Strecke die Ausdauer-Geräte, sonst die Suche über alle Übungen, und „Nicht übernehmen“. `row` = Zeile aus
	`importNames`, null = zu. Die Suche öffnet die Seite als eigenes Sheet, nachdem dieses zu ist.
-->
<script>
	import BottomSheet from '$lib/BottomSheet.svelte';
	import ExerciseThumb from '$lib/ExerciseThumb.svelte';
	import Search from '@lucide/svelte/icons/search';
	import { holder } from '$lib/gesture.js';
	import { ACTIVITIES, activityLabel } from '$lib/cardio';
	import { fitsTarget, isCardioTarget, suggestTargets } from '$lib/appImport.js';

	let { row = null, sub = '', target = '', exercises = [], onpick, onsearch, onclose } = $props();
	const keep = holder();
	const view = $derived(keep(row ? { row, sub, target } : null));
	const list = $derived.by(() => {
		if (!view) return [];
		const found = suggestTargets(view.row.name, exercises, view.row.timed).filter((t) => fitsTarget(t, view.row, exercises));
		const devices = view.row.timed ? ACTIVITIES.map((a) => `c:${a.key}`) : [];
		return [...new Set([...found, ...devices])].filter((t) => t !== view.target)
			.map((t) => (isCardioTarget(t) ? { target: t, name: activityLabel(t.slice(2)) } : { target: t, ex: exercises.find((e) => e.key === t) }));
	});
</script>

<BottomSheet open={!!row} {onclose} title={view ? `„${view.row.name}“ zuordnen` : ''}>
	{#if view}
		<p class="mute">{view.sub}</p>
		{#if list.length}
			<ul class="sugg" data-suggestions>
				{#each list as s (s.target)}
					<li><button type="button" class="secondary" onclick={() => onpick(s.target)}>{#if s.ex}<ExerciseThumb ex={s.ex} />{/if}<span>{s.ex?.name || s.name}</span></button></li>
				{/each}
			</ul>
		{/if}
		<button type="button" class={list.length ? 'secondary' : 'primary'} onclick={onsearch}><Search aria-hidden="true" />{list.length ? 'Andere Übung suchen' : 'Übung suchen'}</button>
		<button type="button" class="tl-textbtn" onclick={() => onpick('')}>Nicht übernehmen</button>
	{/if}
</BottomSheet>

<style>
	p { margin: 0; }
	.sugg { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.sugg button { width: 100%; min-height: 56px; justify-content: flex-start; gap: 12px; text-align: left; }
	.sugg span { overflow-wrap: anywhere; }
	button :global(svg) { width: 18px; height: 18px; flex: none; }
	button:has(> :global(svg)) { gap: 8px; }
</style>
