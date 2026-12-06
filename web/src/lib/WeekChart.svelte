<script>
	import { niceTicks, topRounded, fmtShort, labelSlot } from './chart.js';
	import { WHO_MINUTES } from './stats.js';

	/** weeks: Ergebnis von weekSummary(), älteste zuerst */
	let { weeks } = $props();

	let w = $state(340);
	let active = $state(null);
	const H = 220;
	const P = { l: 40, r: 12, t: 14, b: 28 };
	const GAP = 2;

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
		active = i >= 0 && i < weeks.length ? i : null;
	}
	function key(e) {
		if (e.key === 'ArrowRight') active = Math.min(weeks.length - 1, (active ?? -1) + 1);
		else if (e.key === 'ArrowLeft') active = Math.max(0, (active ?? weeks.length) - 1);
		else if (e.key === 'Escape') active = null;
		else return;
		e.preventDefault();
	}
	// Breite nach Inhalt (gemessen), damit „Wert: n min“ nicht nach dem Doppelpunkt umbricht; am Rand der Fläche bleiben.
	let tipW = $state(160);
	const tipLeft = $derived(active == null ? 0 : Math.max(0, Math.min(cx(active) - tipW / 2, w - tipW)));
</script>

<ul class="legend" aria-hidden="true">
	<li><i class="sw z2"></i>Zone 2</li>
	<li><i class="sw warm"></i>Weiteres Cardio</li>
	<li><i class="ln"></i>Soll Zone 2</li>
	<li><i class="ln who"></i>WHO 150 (gesamt)</li>
</ul>
<div class="chart" bind:clientWidth={w}>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<svg
		width={w}
		height={H}
		role="img"
		aria-label="Ausdauer-Minuten der letzten {weeks.length} Wochen, Zone 2 und weiteres Cardio gestapelt"
		tabindex="0"
		onpointerdown={pick}
		onpointermove={pick}
		onpointerleave={(e) => e.pointerType === 'mouse' && (active = null)}
		onkeydown={key}
		onblur={() => (active = null)}
	>
		{#each ticks as t (t)}
			<line class="gridline" x1={P.l} x2={w - P.r} y1={y(t)} y2={y(t)} />
			<text class="ax" x={P.l - 6} y={y(t) + 4} text-anchor="end">{t}</text>
		{/each}
		{#each weeks as k, i (k.key)}
			{@const z = hgt(k.zone2)}
			{@const m = hgt(k.warm)}
			{#if active === i}<rect class="hl" x={cx(i) - band / 2 + 2} y={P.t} width={Math.max(0, band - 4)} height={H - P.t - P.b} rx="6" />{/if}
			{#if k.zone2 > 0}
				{#if k.warm > 0}
					<rect class="z2" class:pending={k.pending} x={cx(i) - bw / 2} y={y(k.zone2)} width={bw} height={z} />
				{:else}
					<path class="z2" class:pending={k.pending} d={topRounded(cx(i) - bw / 2, y(k.zone2), bw, z)} />
				{/if}
			{/if}
			{#if k.warm > 0}
				<path class="warm" class:pending={k.pending} d={topRounded(cx(i) - bw / 2, y(k.zone2) - m, bw, Math.max(0, m - (k.zone2 > 0 ? GAP : 0)))} />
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
			<span>Zone 2: {k.zone2} von {k.soll} min</span>
			<span>Weiteres Cardio:&nbsp;{k.warm}&nbsp;min</span>
			{#if k.outside}<span class="outs">davon außerhalb:&nbsp;{k.outside}&nbsp;min</span>{/if}
			<span>Ausdauer zusammen:&nbsp;{k.total}&nbsp;min</span>
			{#if k.pending}<span class="pend">inkl. noch nicht hochgeladen</span>{/if}
		</div>
	{/if}
</div>

<style>
	.legend { display: flex; flex-wrap: wrap; gap: 4px 14px; list-style: none; padding: 0; margin: 0 0 10px; font-size: 13px; color: var(--mute); }
	.legend li { display: flex; align-items: center; gap: 6px; }
	.sw { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
	.sw.z2 { background: var(--c-z2); }
	.sw.warm { background: var(--c-warm); }
	.ln { width: 16px; border-top: 2px solid var(--ink); display: inline-block; }
	.ln.who { border-top: 1px solid var(--mute); }
	.chart { position: relative; width: 100%; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
	svg { display: block; overflow: visible; outline-offset: 4px; border-radius: var(--radius-control); }
	svg:focus-visible { outline-width: 2px; }
	.gridline { stroke: var(--line); stroke-width: 1; }
	.ax { fill: var(--mute); font: 12px var(--font-sans); font-variant-numeric: tabular-nums; }
	.rl { fill: var(--ink); font: 600 12px var(--font-sans); paint-order: stroke; stroke: var(--card); stroke-width: 3px; }
	.z2 { fill: var(--c-z2); }
	.warm { fill: var(--c-warm); }
	.pending { opacity: .55; }
	.outs { padding-left: 10px; }
	.hl { fill: var(--soft); }
	.ref { stroke: var(--ink); stroke-width: 1.5; }
	.ref.who { stroke: var(--mute); stroke-width: 1; }
	.step { fill: none; stroke-linejoin: round; }
	.tip {
		position: absolute; top: -8px; width: max-content; max-width: min(240px, 100%); transform: translateY(-100%); pointer-events: none;
		background: var(--ink); color: var(--bg); border-radius: var(--radius-control); padding: 6px 10px; font-size: 13px; line-height: 1.4;
		display: grid; box-shadow: 0 4px 14px var(--shadow-strong);
	}
	.pend { opacity: .8; }
</style>
