<script>
	// Einstellungen → „Scheiben und Gewichte“ (L-Z01): verfügbare Scheiben, Einrichtung je Übung, „Alte Einträge prüfen“ (L-E05).
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Chip from '$lib/Chip.svelte';
	import Message from '$lib/Message.svelte';
	import GearSheet from '$lib/GearSheet.svelte';
	import LoadRefReview from '$lib/LoadRefReview.svelte';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import { toaster } from '$lib/toast.svelte.js';
	import { cachedCatalog, loadCatalog } from '$lib/data';
	import { plates, setAvailable, PLATE_CHOICES } from '$lib/plates';
	import { loadSteps } from '$lib/loadsteps';
	import { gearRows } from '$lib/gearSetup';
	import { reviewCandidates, readChecked } from '$lib/loadRefReview.js';
	import { cachedStatsData, knownEntries, loadStatsData } from '$lib/stats';
	import { trackingOf } from '$lib/exercises';
	import { listIn, listOut, listFlip } from '$lib/motion';
	import { numDe as fmtKg } from '$lib/num';

	const toast = toaster();
	let catalog = $state(cachedCatalog());
	let plateCfg = $state(plates.get());
	let stepCfg = $state(loadSteps.get());
	let plateHint = $state('');
	function togglePlate(p) {
		const on = plateCfg.avail.includes(p);
		if (on && plateCfg.avail.length === 1) { plateHint = 'Mindestens eine Scheibe bleibt ausgewählt.'; return; }
		plateHint = '';
		plateCfg = setAvailable(on ? plateCfg.avail.filter((x) => x !== p) : [...plateCfg.avail, p]);
	}
	const exName = (key) => catalog.exercises.find((e) => e.key === key)?.name || key;
	const gearList = $derived(gearRows({ plates: plateCfg, steps: stepCfg }, exName));
	let gearFor = $state(null);
	let gearPick = $state(false);
	const gearable = (e) => e.kind !== 'cardio' && ['weight_reps', 'assisted'].includes(trackingOf(e));
	const gearEx = (key) => { const e = catalog.exercises.find((x) => x.key === key); return e ? { ...e, tracking: trackingOf(e) } : { key, name: key, tracking: 'weight_reps' }; };
	function pickGear(keys) {
		gearPick = false;
		if (keys[0]) gearFor = gearEx(keys[0]);
	}

	// L-E05: Hinweis „Alte Einträge prüfen“, bis jede Übung mit geändertem Bezug einmal angesehen ist
	let checked = $state(typeof localStorage !== 'undefined' ? readChecked() : {});
	let statsTick = $state(0);
	const reviewEntries = $derived.by(() => { void statsTick; try { return catalog ? knownEntries(cachedStatsData(), catalog) : []; } catch { return []; } });
	const reviewList = $derived(catalog ? reviewCandidates(reviewEntries, catalog.exercises, undefined, checked) : []);
	let reviewKey = $state('');
	function reviewSaved(res) {
		reviewKey = '';
		checked = readChecked();
		if (!res) return;
		loadStatsData().then(() => statsTick++).catch(() => {});
		toast.show(res.text, async () => { await res.undo(); await loadStatsData().catch(() => {}); statsTick++; });
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		loadCatalog().then((c) => (catalog = c)).catch(() => {});
		const unPlates = plates.on((v) => (plateCfg = v));
		const unSteps = loadSteps.on((v) => (stepCfg = v));
		plates.sync();
		loadSteps.sync();
		return () => { unPlates(); unSteps(); toast.clear(); };
	});
</script>

<main>
	<PageHeader title="Scheiben und Gewichte" back="/einstellungen" />

	{#if reviewList.length}
		<!-- L-E05: seit dem 16.12. steht der Bezug am Feld; ältere Gewichte je Übung prüfen und in der App korrigieren -->
		<h2 class="tl-group-label">Alte Einträge prüfen</h2>
		<div class="card tl-set">
			<p class="mute">Bis zum 16.12. stand am Gewicht nur „kg“, jetzt auch, ob es je Hantel oder mit Stange gilt. Prüf, wie du es bis dahin gemeint hast.</p>
			<ul class="prows" data-review-list>
				{#each reviewList as r (r.key)}
					<li><button type="button" class="gearrow" onclick={() => (reviewKey = r.key)}><span><b>{r.name}</b><small>{r.n === 1 ? '1 Tag' : `${r.n} Tage`} vor dem 17.12.</small></span><ChevronRight aria-hidden="true" /></button></li>
				{/each}
			</ul>
		</div>
	{/if}
	<h2 class="tl-group-label" id="plates-avail">Verfügbare Scheiben</h2>
	<div class="card tl-set">
		<p class="mute">Für den Scheibenrechner: Antippen wählt ab oder dazu (kg je Scheibe).</p>
		<div class="pchips" role="group" aria-labelledby="plates-avail">
			{#each PLATE_CHOICES as p (p)}
				{@const on = plateCfg.avail.includes(p)}
				<Chip pressed={on} label="{fmtKg(p)}&nbsp;kg" aria-disabled={on && plateCfg.avail.length === 1 ? 'true' : undefined} onclick={() => togglePlate(p)}>{fmtKg(p)}</Chip>
			{/each}
		</div>
		{#if plateHint}<Message class="msg" text={plateHint} />{/if}
	</div>
	<h2 class="tl-group-label">Übungen</h2>
	<div class="card tl-set">
		{#if gearList.length}
			<ul class="prows" data-gear-list>
				{#each gearList as r (r.key)}
					<li in:listIn out:listOut animate:listFlip><button type="button" class="gearrow" onclick={() => (gearFor = gearEx(r.key))}><span><b>{r.name}</b><small>{r.line}</small></span><ChevronRight aria-hidden="true" /></button></li>
				{/each}
			</ul>
		{:else}
			<p class="mute">Noch keine eingerichtet. Ohne Einrichtung steigert die App in Schritten zu 2,5&nbsp;kg.</p>
		{/if}
		<button type="button" class="secondary" onclick={() => (gearPick = true)}>Übung einrichten</button>
	</div>
</main>

<GearSheet open={!!gearFor} ex={gearFor} onclose={() => (gearFor = null)} />
<LoadRefReview exKey={reviewKey} {catalog} entries={reviewEntries} von="einstellungen" onsaved={reviewSaved} onclose={() => (reviewKey = '')} />
<ExercisePicker open={gearPick} mode="replace" title="Übung einrichten" exercises={catalog.exercises.filter(gearable)} uid={pb.authStore.record?.id || ''} onpick={pickGear} onclose={() => (gearPick = false)} />
<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<style>
	.pchips { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 6px; }
	.pchips :global(.tl-chip) { padding: 0 2px; font-size: var(--fs-lg); font-variant-numeric: tabular-nums; }
	.pchips :global(.tl-chip[aria-disabled='true']) { opacity: .7; }
	.prows { list-style: none; margin: 0; padding: 0; display: grid; }
	.prows li { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 56px; }
	.prows li + li { border-top: 1px solid var(--border); }
	.prows span { display: grid; min-width: 0; }
	.prows b { font-size: var(--fs-lg); overflow-wrap: anywhere; }
	.prows small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.prows .gearrow { flex: 1; min-height: 56px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0; border: 0; background: transparent; color: var(--foreground); text-align: left; font: inherit; }
	.prows .gearrow :global(svg) { width: 18px; height: 18px; flex: none; color: var(--muted-foreground); }
	.secondary { justify-self: start; }
</style>
