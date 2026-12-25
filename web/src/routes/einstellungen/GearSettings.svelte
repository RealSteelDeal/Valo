<script>
	import Disclosure from '$lib/Disclosure.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Disc from '@lucide/svelte/icons/disc';
	import Chip from '$lib/Chip.svelte';
	import Message from '$lib/Message.svelte';
	import { PLATE_CHOICES } from '$lib/plates';
	import { listIn, listOut, listFlip } from '$lib/motion';
	import { useSettings } from './context.js';

	// Akkordeon „Scheiben und Gewichte“ der Einstellungen: Hanteln, Scheiben, Gewichtsschritte je Gerät. Zustand und Abläufe kommen aus der Seite (context.js).
	const cfg = useSettings();
	const { fmtKg, gearEx, togglePlate } = cfg;
	const gearAccTeaser = $derived(cfg.gearAccTeaser);
	const gearFlags = $derived(cfg.gearFlags);
	const acc = $derived(cfg.acc);
	const reviewList = $derived(cfg.reviewList);
	const plateCfg = $derived(cfg.plateCfg);
	const plateHint = $derived(cfg.plateHint);
	const gearList = $derived(cfg.gearList);


</script>

<Disclosure variant="teaser" id="scheiben" level={3} icon={Disc} title="Scheiben und Gewichte" teaser={gearAccTeaser} flags={gearFlags} bind:open={acc.scheiben}>
	<div class="plates">
		{#if reviewList.length}
			<!-- L-E05: seit dem 16.12. steht der Bezug am Feld; ältere Gewichte je Übung prüfen und in der App korrigieren -->
			<h4 class="tl-group-label">Alte Einträge prüfen</h4>
			<p class="mute">Bis zum 16.12. stand am Gewicht nur „kg“, jetzt auch, ob es je Hantel oder mit Stange gilt. Prüf, wie du es bis dahin gemeint hast.</p>
			<ul class="prows" data-review-list>
				{#each reviewList as r (r.key)}
					<li><button type="button" class="gearrow" onclick={() => (cfg.reviewKey = r.key)}><span><b>{r.name}</b><small>{r.n === 1 ? '1 Tag' : `${r.n} Tage`} vor dem 17.12.</small></span><ChevronRight aria-hidden="true" /></button></li>
				{/each}
			</ul>
		{/if}
		<h4 id="plates-avail" class="tl-group-label">Verfügbare Scheiben</h4>
		<p class="mute">Für den Scheibenrechner: Antippen wählt ab oder dazu (kg je Scheibe).</p>
		<div class="pchips" role="group" aria-labelledby="plates-avail">
			{#each PLATE_CHOICES as p (p)}
				{@const on = plateCfg.avail.includes(p)}
				<Chip pressed={on} label="{fmtKg(p)}&nbsp;kg" aria-disabled={on && plateCfg.avail.length === 1 ? 'true' : undefined} onclick={() => togglePlate(p)}>{fmtKg(p)}</Chip>
			{/each}
		</div>
		{#if plateHint}<Message class="msg" text={plateHint} />{/if}
		<h4 class="tl-group-label">Übungen</h4>
		{#if gearList.length}
			<ul class="prows" data-gear-list>
				{#each gearList as r (r.key)}
					<li in:listIn out:listOut animate:listFlip><button type="button" class="gearrow" onclick={() => (cfg.gearFor = gearEx(r.key))}><span><b>{r.name}</b><small>{r.line}</small></span><ChevronRight aria-hidden="true" /></button></li>
				{/each}
			</ul>
		{:else}
			<p class="mute">Noch keine eingerichtet. Ohne Einrichtung steigert die App in Schritten zu 2,5&nbsp;kg.</p>
		{/if}
		<button type="button" class="secondary" onclick={() => (cfg.gearPick = true)}>Übung einrichten</button>
	</div>
</Disclosure>

<style>
	.plates { display: grid; gap: 8px; }
	.plates h4 { margin: 0; }
	.plates p { margin: 0; font-size: var(--fs-md); }
	.pchips { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 6px; margin-top: 8px; }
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
	.plates > .secondary { justify-self: start; }
</style>
