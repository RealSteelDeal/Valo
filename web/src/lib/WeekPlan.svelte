<script>
	// „Diese Woche“ im Tab Plan (L-S01/L-S04, Gruppe G15 Variante A): sieben Tage mit Datum wie der Kalender auf Start.
	// Jeder Tag ist ein Knopf und öffnet das Tag-Sheet (DaySheet): dort „Nur diese Woche“ (verschieben, auslassen,
	// hierher holen) und „Jede Woche“ (Routine, Uhrzeit, Soll – einmal speichern). Keine Auswahl ohne Wirkung mehr
	// (vorher Radiogruppe mit Detailzeile). Verschobene Termine tragen einen Pfeil, erledigte einen Haken, schon an einem
	// anderen Tag erledigte einen hellen Haken (Termin-Modell L-S02). Gespeichert wird über `onsave(plan, text)` (Promise).
	import DaySheet from './DaySheet.svelte';
	import KindIcon from './KindIcon.svelte';
	import { WEEKDAYS } from './notify.js';
	import { weekDays } from './today.js';
	import Check from '@lucide/svelte/icons/check';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';

	let { plan = [], list = [], entries = [], activities = [], since = null, reminder = true, running = false, onstart, onsave, minutes = null, now = new Date() } = $props();

	const days = $derived(weekDays({ entries, plan, list, now, since, activities }));
	let open = $state(null);

	const nameOf = (x) => (x.slot?.routine?.name || (x.planned === 'kraft' ? 'Kraft' : 'Ausdauer'));
	function aria(x, i) {
		const wd = WEEKDAYS[(i + 1) % 7];
		if (!x.slot) return `${x.label} ${x.date} – ${wd}: ${x.kind ? 'erledigt' : 'frei'}`;
		const state = x.slot.done ? (x.early ? `, schon am ${x.early} erledigt` : ', erledigt') : '';
		const moved = x.moved ? `, verschoben von ${x.moved}` : '';
		return `${x.label} ${x.date}, ${nameOf(x)} ${x.slot.entry.time} – ${wd}: ${x.slot.kind === 'kraft' ? 'Kraft' : 'Ausdauer'}, ${x.bonus ? 'Bonus' : 'zählt zum Soll'}${moved}${state}`;
	}
</script>

<div class="week card" data-week>
	<ul class="strip" aria-label="Diese Woche">
		{#each days as x, i (x.key)}
			<li>
				<button type="button" class="dday" class:today={x.today} class:dayrow={!!x.slot} data-day={(i + 1) % 7} data-kind={x.slot?.kind || ''} data-done={x.slot?.done ? (x.early ? 'early' : 'yes') : null} aria-label={aria(x, i)} onclick={() => (open = i)}>
					<span class="dl">{x.label} {x.date}</span>
					<span class="dot" class:rest={!x.slot} class:done={!!x.slot?.done} class:early={!!x.early}>
						{#if x.slot?.done}<Check aria-hidden="true" />{:else if x.slot}<KindIcon kind={x.slot.kind} size="xs" />{/if}
						{#if x.moved}<span class="mv" aria-hidden="true"><ArrowRight /></span>{/if}
					</span>
					<span class="dt">{x.slot ? x.slot.entry.time : 'frei'}</span>
				</button>
			</li>
		{/each}
	</ul>
</div>

<DaySheet von="plan" open={open != null} onclose={() => (open = null)} day={open} {entries} {activities} {plan} {list} {now} {since} {running} {reminder} {onstart} {onsave} {minutes} />

<style>
	.week { padding: 6px 4px; overflow: hidden; }
	/* sieben gleich breite Tage, je ≥ 44 px breit bei 360 px (G) */
	.strip { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0; }
	.dday { width: 100%; min-height: 76px; display: grid; justify-items: center; align-content: center; gap: 5px; padding: 6px 0; border: 1px solid transparent; border-radius: var(--card-radius); background: transparent; font-weight: 400; }
	.dl { font-size: var(--fs-xs); font-weight: 600; color: var(--muted-foreground); white-space: nowrap; }
	.dday.today .dl { color: var(--foreground); text-decoration: underline; text-underline-offset: 3px; }
	.dot { position: relative; width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; }
	.dot.rest { border: 1.5px dashed var(--control-border); }
	.dot.done { background: var(--success-soft); color: var(--success-ink); }
	.dot.early { background: transparent; border: 1.5px solid var(--success-ink); }
	.dot :global(svg) { width: 18px; height: 18px; }
	.mv { position: absolute; right: -6px; top: -4px; width: 16px; height: 16px; display: grid; place-items: center; border-radius: 50%; background: var(--muted); color: var(--foreground); }
	.mv :global(svg) { width: 12px; height: 12px; }
	.dt { font-size: var(--fs-xs); line-height: 1.2; color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
</style>
