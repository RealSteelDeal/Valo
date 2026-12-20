<script>
	// Eine Wochenleiste für Start und Plan (Lukas 18. 12. 2026, Variante A; vorher zwei eigene Leisten, die sich
	// widersprachen: gestrichelt hieß auf Start „geplant“, im Plan „frei“). Oben „Mo 14“ (heute fett, unterstrichen),
	// darunter der Kreis nach Zustand, darunter die Uhrzeit des Termins:
	// erledigt = getönt mit Haken in der Farbe der Art (Kraft --primary, Ausdauer --info), schon an einem anderen Tag
	// erledigt = Rand mit Haken, geplant = gestrichelt mit Symbol der Art, frei = leer (Zustand aus `stripState`: mit Termin
	// zählt der Termin), pausiert = gestreift, roter Punkt = Feiertag. Pfeil = verschoben, kleiner Haken = Einheit der anderen Art, Punkt = sonstige Aktivität. `days` aus `weekDays` (today.js), Name der Leiste und je Tag aus `WEEK_STRIP_LABEL` bzw. `dayLabel` (today.js, überall
	// gleich), `onpick(i)` öffnet das Tag-Sheet.
	import Check from '@lucide/svelte/icons/check';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';

	let { days = [], onpick = undefined, label = WEEK_STRIP_LABEL, canDrag = undefined, canDrop = undefined, ondrop = undefined } = $props();
	import { haptic } from './haptic.js';

	// Ziehen (Wochenplanung neu, Lukas 20. 12. 2026, WP4): einen Termin halten (350 ms, ein Tick Haptik), dann auf einen
	// anderen Tag ziehen; erlaubte Tage leuchten, `ondrop(von, nach)` speichert (die Seite zeigt Rückgängig). Bewegt sich
	// der Finger vor dem Halten, bleibt es ein Scrollen bzw. Tipp. Ohne Maus und Finger bleibt das Tag-Sheet der Weg.
	const HOLD_MS = 350;
	let list = $state();
	let drag = $state(null); // { from, to }
	let press = null; // { id, x, y, i, timer }
	let swallow = false; // Klick nach einem Ziehen nicht als Tipp werten
	const indexAt = (x) => {
		const r = list.getBoundingClientRect();
		return Math.max(0, Math.min(days.length - 1, Math.floor(((x - r.left) / r.width) * days.length)));
	};
	function down(e, i) {
		if (!ondrop || !canDrag?.(i) || e.button > 0) return;
		const p = { id: e.pointerId, x: e.clientX, y: e.clientY, i, timer: 0 };
		p.timer = setTimeout(() => {
			drag = { from: i, to: i };
			haptic('light');
			try { e.target.setPointerCapture?.(p.id); } catch { /* schon losgelassen */ }
		}, HOLD_MS);
		press = p;
	}
	function move(e) {
		if (!press || e.pointerId !== press.id) return;
		if (!drag) {
			if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) cancel();
			return;
		}
		e.preventDefault();
		const to = indexAt(e.clientX);
		if (to !== drag.to) drag = { ...drag, to };
	}
	function up(e) {
		if (!press || e.pointerId !== press.id) return;
		const d = drag;
		cancel();
		if (!d) return;
		swallow = true;
		setTimeout(() => (swallow = false), 0);
		if (d.to !== d.from && canDrop?.(d.from, d.to)) ondrop(d.from, d.to);
	}
	function cancel() {
		if (press) clearTimeout(press.timer);
		press = null;
		drag = null;
	}
	const pick = (i) => {
		if (swallow) return;
		onpick?.(i);
	};

	import { stripState, dayLabel, WEEK_STRIP_LABEL } from './today.js';
</script>

{#snippet cell(d, st)}
	<span class="dl">{d.label} {d.date}</span>
	<span class="dm" aria-hidden="true">
		{#if st.state === 'done' || st.state === 'early'}<Check strokeWidth={3} />{:else if (st.state === 'planned' || st.state === 'paused') && d.slot}{#if d.slot.kind === 'kraft'}<Dumbbell />{:else}<HeartPulse />{/if}{/if}
		{#if d.moved}<span class="mv"><ArrowRight /></span>{/if}
		{#if st.also}<span class="also" data-tone={st.also}><Check strokeWidth={3} /></span>{/if}
		{#if d.outside}<span class="tl-art-dot" data-outside={d.outside}></span>{/if}
		{#if d.holiday}<span class="hol"></span>{/if}
	</span>
	<span class="dt">{d.slot ? d.slot.entry.time : ''}</span>
{/snippet}

<ol class={onpick ? 'days' : 'dstatic'} aria-label={label} bind:this={list} data-dragging={drag ? '' : undefined}>
	{#each days as d, i (d.key)}
		{@const st = stripState(d)}
		<li class:today={d.today} data-day={d.key} data-kind={d.kind} data-planned={d.planned} data-state={st.state} data-tone={st.tone} data-before={d.before ? '' : undefined} data-early={d.early ? '' : undefined} data-paused={d.paused ? '' : undefined} data-holiday={d.holiday ? '' : undefined} data-drag={drag?.from === i ? 'from' : drag && drag.to === i ? (canDrop?.(drag.from, i) ? 'ok' : 'no') : drag && canDrop?.(drag.from, i) ? 'can' : undefined}>
			{#if onpick}
				<button type="button" class="dbtn" class:dayrow={!!d.slot} data-done={d.slot?.done ? (d.early ? 'early' : 'yes') : null} aria-haspopup="dialog" aria-label={dayLabel(d, i)} onclick={() => pick(i)} onpointerdown={ondrop ? (e) => down(e, i) : undefined} onpointermove={ondrop ? move : undefined} onpointerup={ondrop ? up : undefined} onpointercancel={ondrop ? cancel : undefined} oncontextmenu={ondrop ? (e) => drag && e.preventDefault() : undefined}>{@render cell(d, st)}</button>
			{:else}
				<span class="dcell"><span class="sr">{dayLabel(d, i)}</span><span class="cellin" aria-hidden="true">{@render cell(d, st)}</span></span>
			{/if}
		</li>
	{/each}
</ol>

<style>
	/* sieben gleich breite Spalten; die ganze Spalte ist der Knopf, damit jeder Tag auch bei 360 px ≥ 44 px breit ist */
	/* ohne onpick (nächste Woche im Plan-Tab): nur zum Ansehen, ein Knopf darunter führt ins Ritual; Klasse `dstatic`, Zellen ohne Knopf */
	.days, .dstatic { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0; text-align: center; }
	.cellin { display: contents; }
	.dbtn, .dcell { width: 100%; min-height: 76px; display: grid; gap: 8px; justify-items: center; align-content: center; padding: 4px 0; border: 0; background: transparent; color: inherit; font: inherit; }
	.dl { font-size: var(--fs-xs); font-weight: 600; color: var(--muted-foreground); white-space: nowrap; }
	.today .dl { color: var(--foreground); font-weight: 800; text-decoration: underline; text-underline-offset: 3px; }
	.dm { position: relative; box-sizing: border-box; width: var(--day-size); height: var(--day-size); border-radius: 50%; display: grid; place-items: center; border: 2px solid transparent; background: var(--muted); color: var(--foreground); }
	.dm :global(svg) { width: 16px; height: 16px; }
	.dt { min-height: 1.2em; font-size: var(--fs-xs); line-height: 1.2; color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	/* heute ohne Termin: Rand in --foreground, damit „heute“ auch ohne Farbe auffällt */
	.today[data-state='free'] .dm { border-color: var(--foreground); }
	/* vor der Kontoerstellung: neutral, nichts wirkt verpasst (Einfach 3.1) */
	[data-before][data-state='free'] .dm { background: transparent; }
	[data-state='planned'] .dm { border-style: dashed; background: transparent; }
	[data-state='early'] .dm { background: transparent; }
	[data-tone='kraft']:not([data-state='free']) .dm { border-color: var(--primary); color: var(--primary-ink); }
	[data-tone='ausdauer']:not([data-state='free']) .dm { border-color: var(--info); color: var(--info-ink); }
	/* erledigt = getönt, nicht gefüllt (Verschlanken N7) */
	[data-state='done'][data-tone='kraft'] .dm { background: var(--primary-soft); border-color: var(--primary); color: var(--primary-ink); }
	[data-state='done'][data-tone='ausdauer'] .dm { background: var(--info-soft); border-color: var(--info); color: var(--info-ink); }
	/* Einheit der anderen Art an einem Tag mit offenem Termin: kleiner getönter Haken unten rechts */
	.also { position: absolute; right: -5px; bottom: -4px; width: 16px; height: 16px; display: grid; place-items: center; border-radius: 50%; box-shadow: 0 0 0 2px var(--card); }
	.also[data-tone='kraft'] { background: var(--primary-soft); color: var(--primary-ink); }
	.also[data-tone='ausdauer'] { background: var(--info-soft); color: var(--info-ink); }
	.also :global(svg) { width: 11px; height: 11px; }
	/* pausiert (Wochenplanung neu, 20. 12. 2026): gestreift, offener Termin ohne Farbe der Art */
	li[data-paused]:is([data-state='paused'], [data-state='free']) .dm { background: repeating-linear-gradient(135deg, var(--muted) 0 3px, transparent 3px 6px); border-color: var(--control-border); color: var(--muted-foreground); }
	/* Feiertag (W2): roter Punkt oben links, Name im aria-label */
	.hol { position: absolute; left: -3px; top: -3px; width: 9px; height: 9px; border-radius: 50%; background: var(--destructive); box-shadow: 0 0 0 2px var(--card); }
	.mv { position: absolute; right: -5px; top: -5px; width: 16px; height: 16px; display: grid; place-items: center; border-radius: 50%; background: var(--muted); color: var(--foreground); }
	.mv :global(svg) { width: 12px; height: 12px; }
	/* Ziehen: halten hebt den Tag an, erlaubte Ziele mit hellem Ring, das Ziel unter dem Finger getönt (gestrichelt bleibt „geplant“) */
	.days .dbtn { -webkit-touch-callout: none; user-select: none; touch-action: pan-y; }
	[data-dragging] { cursor: grabbing; }
	li[data-drag='from'] .dm { transform: scale(1.15); box-shadow: 0 4px 12px var(--shadow-strong); }
	li[data-drag='can'] .dm { outline: 2px solid var(--primary-soft); outline-offset: 2px; }
	li[data-drag='ok'] .dm { outline: 2px solid var(--primary); outline-offset: 2px; background: var(--primary-soft); }
	li[data-drag='no'] .dm { outline: 2px solid var(--destructive); outline-offset: 2px; }
	@media (prefers-reduced-motion: no-preference) { .dm { transition: transform 150ms var(--ease-out); } }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
