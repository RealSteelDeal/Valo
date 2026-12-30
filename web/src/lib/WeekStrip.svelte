<script>
	// Eine Wochenleiste für Start und Plan (Lukas 18. 12. 2026, Variante A; vorher zwei eigene Leisten, die sich
	// widersprachen: gestrichelt hieß auf Start „geplant“, im Plan „frei“). Oben „Mo 14“ (heute fett, unterstrichen),
	// darunter der Kreis nach Zustand, darunter die Uhrzeit des Termins:
	// erledigt = getönt mit Haken in der Farbe der Art (Kraft --primary, Ausdauer --info), schon an einem anderen Tag
	// erledigt = Rand mit Haken, geplant = gestrichelt mit Symbol der Art, frei = leer (Zustand aus `stripState`: mit Termin
	// zählt der Termin), pausierte Tage = ein durchgehendes Band (30. 12. 2026, vorher gestreifte Kreise), roter Punkt = Feiertag. Pfeil = verschoben, kleiner Haken = Einheit der anderen Art, Punkt = sonstige Aktivität. `days` aus `weekDays` (today.js), Name der Leiste und je Tag aus `WEEK_STRIP_LABEL` bzw. `dayLabel` (today.js, überall
	// gleich), `onpick(i)` öffnet das Tag-Sheet. Verschieben per Ziehen gibt es nur im Tab Plan (`WeekAgenda`, 20. 12. 2026).
	import Check from '@lucide/svelte/icons/check';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';

	let { days = [], onpick = undefined, label = WEEK_STRIP_LABEL, paused = undefined } = $props();

	// Enden des Bands: rund, wo die Pause beginnt bzw. endet; läuft sie über die Woche hinaus (`paused(Tag)`), gerade
	const beside = (d, n) => {
		const [y, m, day] = d.key.split('-').map(Number);
		return !!paused?.(new Date(y, m - 1, day + n));
	};
	const band = (d, i) => {
		if (!d.paused) return undefined;
		const from = !(i ? days[i - 1].paused : beside(d, -1));
		const to = !(i < days.length - 1 ? days[i + 1].paused : beside(d, 1));
		return from && to ? 'one' : from ? 'from' : to ? 'to' : 'mid';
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

<ol class={onpick ? 'days' : 'dstatic'} aria-label={label}>
	{#each days as d, i (d.key)}
		{@const st = stripState(d)}
		<li class:today={d.today} data-day={d.key} data-kind={d.kind} data-planned={d.planned} data-state={st.state} data-tone={st.tone} data-before={d.before ? '' : undefined} data-early={d.early ? '' : undefined} data-paused={band(d, i)} data-holiday={d.holiday ? '' : undefined}>
			{#if onpick}
				<button type="button" class="dbtn" class:dayrow={!!d.slot} data-done={d.slot?.done ? (d.early ? 'early' : 'yes') : null} aria-haspopup="dialog" aria-label={dayLabel(d, i)} onclick={() => onpick(i)}>{@render cell(d, st)}</button>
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
	/* pausiert: Band hinter den Kreisen, offener Termin ohne Farbe der Art, heute gefüllt */
	li[data-paused]:is([data-state='paused'], [data-state='free']) .dm { background: transparent; border-color: transparent; color: var(--muted-foreground); }
	li.today[data-paused]:is([data-state='paused'], [data-state='free']) .dm { background: var(--foreground); border-color: var(--foreground); color: var(--background); }
	li[data-paused] { container-type: inline-size; isolation: isolate; --r: 999px; }
	li[data-paused] .dm::before { content: ''; position: absolute; z-index: -1; left: 50%; top: 50%; width: 100cqw; height: calc(var(--day-size) + 6px); transform: translate(-50%, -50%); box-sizing: border-box; background: color-mix(in oklab, var(--foreground) 10%, transparent); border: 1px solid color-mix(in oklab, var(--foreground) 24%, transparent); border-width: 1px 0; }
	li[data-paused='from'] .dm::before { border-left-width: 1px; border-radius: var(--r) 0 0 var(--r); }
	li[data-paused='to'] .dm::before { border-right-width: 1px; border-radius: 0 var(--r) var(--r) 0; }
	li[data-paused='one'] .dm::before { border-width: 1px; border-radius: var(--r); }
	/* Feiertag (W2): roter Punkt oben links, Name im aria-label */
	.hol { position: absolute; left: -3px; top: -3px; width: 9px; height: 9px; border-radius: 50%; background: var(--destructive); box-shadow: 0 0 0 2px var(--card); }
	.mv { position: absolute; right: -5px; top: -5px; width: 16px; height: 16px; display: grid; place-items: center; border-radius: 50%; background: var(--muted); color: var(--foreground); }
	.mv :global(svg) { width: 12px; height: 12px; }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
