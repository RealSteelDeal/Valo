<script>
	// Jahresbild (Paket 3, A5): je Kalenderwoche eine Spalte, je Tag ein Feld in vier Stufen nach Minuten (leer = kein Trainingstag). Nur Übersicht:
	// Die Felder sind keine Tippziele, die Monatsnamen darüber führen in den Monat; die Zahlen stehen in der Tabelle darunter.
	import { tick } from 'svelte';
	import { HEAT_STEPS } from './period.js';
	import { MONTH_NAMES } from './monthStats.js';

	let { grid, year, summary = '', onmonth, firstMonth = 0, lastMonth = 11 } = $props();
	let box = $state();
	// 12 px Feld + 2 px Abstand; im breiten Fenster so viel kleiner, dass das ganze Jahr ohne Scrollen in die Karte passt
	let width = $state(0);
	const CELL = $derived(width >= grid.weeks.length * 12 ? Math.min(14, Math.floor(width / grid.weeks.length)) : 14);
	// Beginn rechts: die laufende Woche ist im Bild
	$effect(() => {
		void grid;
		tick().then(() => { if (box) box.scrollLeft = box.scrollWidth; });
	});
	const legend = [`unter ${HEAT_STEPS[0]}`, `ab ${HEAT_STEPS[0]}`, `ab ${HEAT_STEPS[1]}`, `ab ${HEAT_STEPS[2]}`];
</script>

<div class="heat" data-testid="year-heatmap">
	<div class="scroll" bind:this={box} bind:clientWidth={width} style:--cell="{CELL - 2}px">
		<div class="inner" style:width="{grid.weeks.length * CELL}px">
			<div class="months">
				{#each grid.months as mo (mo.m)}
					<button type="button" class="mbtn" style:left="{mo.col * CELL}px" disabled={mo.m > lastMonth || mo.m < firstMonth} aria-label="{mo.label}: {MONTH_NAMES[mo.m]} {year} ansehen" onclick={() => onmonth(mo.m)}>{mo.label}</button>
				{/each}
			</div>
			<div class="cells" role="img" aria-label={summary}>
				{#each grid.weeks as w (w.week)}
					<div class="wcol">
						{#each w.days as d (d.key)}<span class="cell" class:future={d.future} class:out={d.out} data-level={d.level} data-day={d.key}></span>{/each}
					</div>
				{/each}
			</div>
		</div>
	</div>
	<p class="hkey">
		<span class="lw">Minuten am Tag</span>
		{#each legend as text, i (text)}<span class="li"><span class="cell" data-level={i + 1}></span>{text}</span>{/each}
	</p>
</div>

<style>
	.cell.out { visibility: hidden; }
	.heat { margin-top: 12px; }
	.scroll { overflow-x: auto; scrollbar-width: thin; padding-bottom: 4px; }
	.inner { position: relative; margin: 0 auto; }
	.months { position: relative; height: 44px; }
	.mbtn { position: absolute; top: 0; height: 44px; min-width: 44px; padding: 0 2px; border: 0; background: transparent; text-align: left; font-size: var(--fs-xs); color: var(--info-ink); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--border); }
	.mbtn:disabled { color: var(--muted-foreground); text-decoration: none; opacity: 0.6; }
	.cells { display: flex; gap: 2px; }
	.wcol { display: grid; gap: 2px; }
	.cell { display: block; width: var(--cell, 12px); height: var(--cell, 12px); border-radius: 3px; box-shadow: inset 0 0 0 1px var(--border); }
	.cell.future { opacity: 0.35; }
	.cell[data-level='1'] { background: color-mix(in oklch, var(--chart-1) 28%, var(--card)); box-shadow: none; }
	.cell[data-level='2'] { background: color-mix(in oklch, var(--chart-1) 52%, var(--card)); box-shadow: none; }
	.cell[data-level='3'] { background: color-mix(in oklch, var(--chart-1) 76%, var(--card)); box-shadow: none; }
	.cell[data-level='4'] { background: var(--chart-1); box-shadow: none; }
	.hkey { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: 8px 0 0; font-size: var(--fs-xs); color: var(--muted-foreground); }
	.lw { flex: 1 0 100%; }
	.li { display: inline-flex; align-items: center; gap: 4px; }
</style>
