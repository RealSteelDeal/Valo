<script>
	// „Diese Woche“ im Tab Plan (L-S01/L-S04, Gruppe G15 Variante A): dieselbe Leiste wie auf Start (`WeekStrip`, seit 18. 12. 2026).
	// Jeder Tag ist ein Knopf und öffnet das Tag-Sheet (DaySheet): dort „Nur diese Woche“ (verschieben, auslassen,
	// hierher holen) und „Jede Woche“ (Routine, Uhrzeit, Soll – einmal speichern). Keine Auswahl ohne Wirkung mehr
	// (vorher Radiogruppe mit Detailzeile). Verschobene Termine tragen einen Pfeil, erledigte einen Haken, schon an einem
	// anderen Tag erledigte einen hellen Haken (Termin-Modell L-S02). Gespeichert wird über `onsave(plan, text)` (Promise).
	import DaySheet from './DaySheet.svelte';
	import WeekStrip from './WeekStrip.svelte';
	import { WEEKDAYS } from './notify.js';
	import { weekDays, stripState } from './today.js';

	let { plan = [], list = [], entries = [], activities = [], since = null, reminder = true, running = false, onstart, onsave, minutes = null, now = new Date() } = $props();

	const days = $derived(weekDays({ entries, plan, list, now, since, activities }));
	let open = $state(null);

	const nameOf = (x) => (x.slot?.routine?.name || (x.planned === 'kraft' ? 'Kraft' : 'Ausdauer'));
	function aria(x, i) {
		const wd = WEEKDAYS[(i + 1) % 7];
		if (!x.slot) return `${x.label} ${x.date} – ${wd}: ${x.kind ? 'erledigt' : 'frei'}`;
		const state = x.slot.done ? (x.early ? `, schon am ${x.early} erledigt` : ', erledigt') : '';
		const moved = x.moved ? `, verschoben von ${x.moved}` : '';
		const also = stripState(x).also;
		return `${x.label} ${x.date}, ${nameOf(x)} ${x.slot.entry.time} – ${wd}: ${x.slot.kind === 'kraft' ? 'Kraft' : 'Ausdauer'}, ${x.bonus ? 'Bonus' : 'zählt zum Soll'}${moved}${state}${also ? `, ${also === 'kraft' ? 'Kraft' : 'Ausdauer'} erledigt` : ''}`;
	}
</script>

<div class="week card" data-week>
	<WeekStrip {days} label={aria} onpick={(i) => (open = i)} />
</div>

<DaySheet von="plan" open={open != null} onclose={() => (open = null)} day={open} {entries} {activities} {plan} {list} {now} {since} {running} {reminder} {onstart} {onsave} {minutes} />

<style>
	.week { padding: 2px 4px; overflow: hidden; }
</style>
