<script>
	// „Diese Woche“ im Tab Plan (L-S01/L-S04, Gruppe G15 Variante A): dieselbe Leiste wie auf Start (`WeekStrip`, seit 18. 12. 2026).
	// Jeder Tag ist ein Knopf und öffnet das Tag-Sheet (DaySheet): dort „Nur diese Woche“ (verschieben, auslassen,
	// hierher holen) und „Jede Woche“ (Routine, Uhrzeit, Soll – einmal speichern). Keine Auswahl ohne Wirkung mehr
	// (vorher Radiogruppe mit Detailzeile). Verschobene Termine tragen einen Pfeil, erledigte einen Haken, schon an einem
	// anderen Tag erledigte einen hellen Haken (Termin-Modell L-S02). Gespeichert wird über `onsave(plan, text)` (Promise).
	import DaySheet from './DaySheet.svelte';
	import WeekStrip from './WeekStrip.svelte';
	import { weekDays } from './today.js';

	let { plan = [], list = [], entries = [], activities = [], since = null, paused = () => false, reminder = true, running = false, onstart, onsave, minutes = null, now = new Date() } = $props();

	const days = $derived(weekDays({ entries, plan, list, now, since, activities, paused }));
	let open = $state(null);
</script>

<div class="week card" data-week>
	<WeekStrip {days} onpick={(i) => (open = i)} />
</div>

<DaySheet von="plan" open={open != null} onclose={() => (open = null)} day={open} {entries} {activities} {plan} {list} {now} {since} {paused} {running} {reminder} {onstart} {onsave} {minutes} />

<style>
	.week { padding: 2px 4px; overflow: hidden; }
</style>
