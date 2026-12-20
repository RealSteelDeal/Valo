<script>
	// „Diese Woche“ im Tab Plan (L-S01/L-S04): seit 20. 12. 2026 eine Tagesliste mit Griff (`WeekAgenda`, Skizze K3;
	// vorher dieselbe runde Leiste wie auf Start, die bleibt dort). Jeder Tag ist ein Knopf und öffnet das Tag-Sheet (DaySheet): dort „Nur diese Woche“ (verschieben, auslassen,
	// hierher holen) und „Jede Woche“ (Routine, Uhrzeit, Soll – einmal speichern). Keine Auswahl ohne Wirkung mehr
	// (vorher Radiogruppe mit Detailzeile). Verschobene Termine tragen einen Pfeil, erledigte einen Haken, schon an einem
	// anderen Tag erledigte einen hellen Haken (Termin-Modell L-S02). Gespeichert wird über `onsave(plan, text)` (Promise),
	// ein Fehler beim Ziehen geht an `onfail(e)` (Hinweis der Seite, z. B. ohne Netz).
	import DaySheet from './DaySheet.svelte';
	import WeekAgenda from './WeekAgenda.svelte';
	import { weekDays, weekSlots, moveChoices } from './today.js';
	import { withOnce, mondayKey } from './schedule.js';
	import { routineLabel } from './routineName.js';

	let { plan = [], list = [], entries = [], activities = [], since = null, paused = () => false, reminder = true, running = false, onstart, onsave, onfail, minutes = null, now = new Date() } = $props();

	const days = $derived(weekDays({ entries, plan, list, now, since, activities, paused }));
	// Ziehen am Griff (WP4, K3): wie „Verschieben“ im Tag-Sheet, nur diese Woche (`once`), dieselben erlaubten Tage (moveChoices)
	const slots = $derived(weekSlots({ entries, plan, list, now, since, activities, paused }));
	const slotOf = (i) => slots[i]?.slots.find((s) => !s.done) || null;
	// Griff nur an der gezeigten Karte, wenn sie der offene Termin ist (zwei Termine am Tag: der erledigte trägt keinen)
	const canGrip = (i) => !!slotOf(i) && slotOf(i) === slots[i]?.slots[0];
	const canDrag = (i) => !running && !slots[i]?.paused && !!slotOf(i) && moveChoices(slots, slotOf(i), now).some((c) => c.ok);
	const canDrop = (from, to) => {
		const s = slotOf(from);
		return !!s && !slots[to]?.paused && !!moveChoices(slots, s, now).find((c) => c.i === to)?.ok;
	};
	function drop(from, to) {
		const s = slotOf(from);
		const c = s && moveChoices(slots, s, now).find((x) => x.i === to);
		if (!c?.ok) return;
		const name = routineLabel(s.routine?.name, { kind: false, day: slots[from].date.toLocaleDateString('de-AT', { weekday: 'long' }) }) || (s.kind === 'kraft' ? 'Kraft' : 'Ausdauer');
		onsave?.(withOnce(plan, s.entry, mondayKey(now), { day: c.date.getDay() }), `${name} auf ${c.long} verschoben, nur diese Woche`)?.catch?.((e) => onfail?.(e));
	}
	let open = $state(null);
</script>

<div class="week card" data-week>
	<WeekAgenda {days} onpick={(i) => (open = i)} {canGrip} {canDrag} {canDrop} ondrop={drop} {minutes} />
</div>

<DaySheet von="plan" open={open != null} onclose={() => (open = null)} day={open} {entries} {activities} {plan} {list} {now} {since} {paused} {running} {reminder} {onstart} {onsave} {minutes} />

<style>
	.week { padding: 2px 8px; }
</style>
