<script>
	import { niceTicks, topRounded, fmtShort, labelSlot } from './chart.js';
	import { WHO_MINUTES } from './stats.js';

	/** weeks: Ergebnis von weekSummary(), älteste zuerst; ein Balken Ausdauer pro Woche (ein Topf seit 7. 12. 2026) */
	let { weeks } = $props();
	// Zuschlag für zügige Minuten (brisk.js): eigener, schraffierter Abschnitt oben auf dem Balken (Muster, nicht nur Farbe)
	const anyExtra = $derived(weeks.some((k) => (k.extra || 0) > 0));
	const uid = $props.id();

	let w = $state(340);
	// `picked` merkt die Wahl, `active` gilt nur, solange es den Punkt noch gibt (Reihe kann kürzer werden)
	let picked = $state(null);
	const active = $derived(picked != null && picked < weeks.length ? picked : null);
	const H = 220;
	const P = { l: 40, r: 12, t: 14, b: 28 };

	const lastSoll = $derived(weeks[weeks.length - 1]?.soll || 0);
	const ticks = $derived(niceTicks(0, Math.max(WHO_MINUTES, ...weeks.map((k) => Math.max(k.total, k.soll))) * 1.05));
	const top = $derived(ticks[ticks.length - 1]);
	// Breite 0 (Element noch nicht ausgelegt): keine negativen Maße an rect (Konsolenfehler)
	const band = $derived(Math.max(0, (w - P.l - P.r) / Math.max(1, weeks.length)));
	const bw = $derived(Math.min(24, band * 0.55));
	const cx = (i) => P.l + band * (i + 0.5);
	const y = (v) => P.t + (1 - v / top) * (H - P.t - P.b);
	const hgt = (v) => (v / top) * (H - P.t - P.b);
	// Soll als Stufenlinie: jede Woche hat ihr eigenes Soll (Phasenwechsel).
	const sollPath = $derived(weeks.map((k, i) => `${i ? 'L' : 'M'}${i ? cx(i) - band / 2 : P.l},${y(k.soll)}H${i === weeks.length - 1 ? w - P.r : cx(i) + band / 2}`).join(''));

	// „Soll n“ nicht auf einem Balken (Korrektur B2, B36): rechts am Ende, sonst weiter links über einer Woche mit demselben Soll
	const sollX = $derived(lastSoll ? labelSlot(weeks.map((k, i) => ({ left: cx(i) - band / 2, right: cx(i) + band / 2, x0: cx(i) - bw / 2, x1: cx(i) + bw / 2, top: y(k.total), same: k.soll === lastSoll })), { lw: `Soll ${lastSoll}`.length * 7 + 4, ly: y(lastSoll), end: w - P.r }) ?? w - P.r : 0);

	function pick(e) {
		const r = e.currentTarget.getBoundingClientRect();
		const i = Math.floor((e.clientX - r.left - P.l) / band);
		picked = i >= 0 && i < weeks.length ? i : null;
	}
	function key(e) {
		if (e.key === 'ArrowRight') picked = Math.min(weeks.length - 1, (active ?? -1) + 1);
		else if (e.key === 'ArrowLeft') picked = Math.max(0, (active ?? weeks.length) - 1);
		else if (e.key === 'Escape') picked = null;
		else return;
		e.preventDefault();
	}
	// Kurzfassung für Screenreader (V46): Werte sonst nur per Antippen bzw. Pfeiltasten
	const summary = $derived.by(() => {
		const last = weeks[weeks.length - 1];
		if (!last) return '';
		const avg = Math.round(weeks.reduce((n, k) => n + k.zone2, 0) / weeks.length);
		const extra = last.extra ? `, davon ${last.extra}\u00a0min zügig, doppelt gezählt` : '';
		return `: zuletzt ${last.zone2}${last.soll ? ` von ${last.soll}` : ''}\u00a0min${extra}, Ø ${avg}\u00a0min pro Woche, WHO ${WHO_MINUTES}\u00a0min`;
	});
	// Breite nach Inhalt (gemessen), damit „Wert: n min“ nicht nach dem Doppelpunkt umbricht; am Rand der Fläche bleiben.
	let tipW = $state(160);
	const tipLeft = $derived(active == null ? 0 : Math.max(0, Math.min(cx(active) - tipW / 2, w - tipW)));
</script>

<ul class="legend" aria-hidden="true">
	<li><i class="sw z2"></i>Ausdauer</li>
	<li><i class="ln"></i>Soll Ausdauer</li>
	<li><i class="ln who"></i>WHO 150</li>
	{#if anyExtra}<li><i class="sw hatch"></i>Zügig, zählt doppelt</li>{/if}
</ul>
<div class="chart" bind:clientWidth={w}>
	<!-- Diagramm als Bild mit Tastatur (tabindex, keydown) und Zeigen per Finger/Maus -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<svg
		width={w}
		height={H}
		role="img"
		aria-label="Ausdauer-Minuten der letzten {weeks.length} Wochen{summary}"
		tabindex="0"
		onpointerdown={pick}
		onpointermove={pick}
		onpointerleave={(e) => e.pointerType === 'mouse' && (picked = null)}
		onkeydown={key}
		onblur={() => (picked = null)}
	>
		{#if anyExtra}
			<defs><pattern id="hatch-{uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="hatch-bg" width="6" height="6" /><line class="hatch-ln" x1="0" y1="0" x2="0" y2="6" /></pattern></defs>
		{/if}
		{#each ticks as t (t)}
			<line class="gridline" x1={P.l} x2={w - P.r} y1={y(t)} y2={y(t)} />
			<text class="ax" x={P.l - 6} y={y(t) + 4} text-anchor="end">{t}</text>
		{/each}
		{#each weeks as k, i (k.key)}
			{@const z = hgt(k.zone2)}
			{#if active === i}<rect class="hl" x={cx(i) - band / 2 + 2} y={P.t} width={Math.max(0, band - 4)} height={H - P.t - P.b} rx="6" />{/if}
			{@const ex = Math.min(k.extra || 0, k.zone2)}
			{#if k.zone2 - ex > 0}
				<path class="z2" class:pending={k.pending} d={topRounded(cx(i) - bw / 2, y(k.zone2 - ex), bw, z - hgt(ex))} />
			{/if}
			{#if ex > 0}
				<rect class:pending={k.pending} x={cx(i) - bw / 2} y={y(k.zone2)} width={bw} height={Math.max(0, hgt(ex) - 1.5)} rx="4" fill="url(#hatch-{uid})" />
			{/if}
			{#if weeks.length <= 5 || (weeks.length - 1 - i) % 2 === 0}
				<text class="ax" x={cx(i)} y={H - 8} text-anchor="middle">KW {k.week}</text>
			{/if}
		{/each}
		{#if lastSoll}
			<path class="ref step" d={sollPath} />
			<text class="rl soll" x={sollX} y={y(lastSoll) - 5} text-anchor="end">Soll {lastSoll}</text>
		{/if}
		<line class="ref who" x1={P.l} x2={w - P.r} y1={y(WHO_MINUTES)} y2={y(WHO_MINUTES)} />
		<text class="rl" x={w - P.r} y={y(WHO_MINUTES) - 5} text-anchor="end">WHO {WHO_MINUTES}</text>
	</svg>
	{#if active != null}
		{@const k = weeks[active]}
		<div class="tip" style="left:{tipLeft}px" role="status" bind:offsetWidth={tipW}>
			<b>KW {k.week} · ab {fmtShort(k.start)}</b>
			<span>{k.soll ? `Ausdauer: ${k.zone2} von ${k.soll}\u00a0min` : `Ausdauer: ${k.zone2}\u00a0min`}</span>
			{#if k.extra}<span class="outs">davon {k.extra}&nbsp;min zügig ×2</span>{/if}
			{#if k.outside}<span class="outs">davon sonstige Aktivitäten: {k.outside}&nbsp;min</span>{/if}
			{#if k.pending}<span class="pend">inkl. noch nicht hochgeladen</span>{/if}
		</div>
	{/if}
</div>

<style>
	.legend { display: flex; flex-wrap: wrap; gap: 4px 14px; list-style: none; padding: 0; margin: 0 0 10px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.legend li { display: flex; align-items: center; gap: 6px; }
	.sw { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
	.sw.z2 { background: var(--chart-1); }
	.sw.hatch { background: repeating-linear-gradient(135deg, var(--chart-1) 0 2px, transparent 2px 4px); box-shadow: inset 0 0 0 1px var(--chart-1); }
	.hatch-bg { fill: var(--chart-1); opacity: .28; }
	.hatch-ln { stroke: var(--chart-1); stroke-width: 3; }
	.ln { width: 16px; border-top: 2px solid var(--foreground); display: inline-block; }
	.ln.who { border-top: 1px solid var(--muted-foreground); }
	.chart { position: relative; width: 100%; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
	svg { display: block; overflow: visible; outline-offset: 4px; border-radius: var(--radius-control); }
	svg:focus-visible { outline-width: 2px; }
	.gridline { stroke: var(--border); stroke-width: 1; }
	.ax { fill: var(--muted-foreground); font: var(--fs-xs) var(--font-sans); font-variant-numeric: tabular-nums; }
	.rl { fill: var(--foreground); font: 600 var(--fs-xs) var(--font-sans); paint-order: stroke; stroke: var(--card); stroke-width: 3px; }
	.z2 { fill: var(--chart-1); }
	.pending { opacity: .55; }
	.outs { padding-left: 10px; }
	.hl { fill: var(--muted); }
	.ref { stroke: var(--foreground); stroke-width: 1.5; }
	.ref.who { stroke: var(--muted-foreground); stroke-width: 1; }
	.step { fill: none; stroke-linejoin: round; }
	.tip {
		position: absolute; top: -8px; width: max-content; max-width: min(280px, 100%); transform: translateY(-100%); pointer-events: none;
		background: var(--foreground); color: var(--background); border-radius: var(--radius-control); padding: 6px 10px; font-size: var(--fs-sm); line-height: 1.4;
		display: grid; box-shadow: 0 4px 14px var(--shadow-strong);
	}
	.pend { opacity: .8; }
</style>
