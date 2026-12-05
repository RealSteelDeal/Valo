<script>
	import { niceTicks, fmtShort } from './chart.js';

	/**
	 * points: [{ date: Date, value: number, pending?: boolean }]
	 * trend: optional gleiche Länge/Daten wie points (z. B. 7-Tage-Mittel) – dann ist diese Linie die
	 * Hauptlinie, die Einzelwerte bleiben als Punkte. goal: optionale Ziellinie (gestrichelt).
	 * marks: optionale Meilenstein-Linien [{ value, label, reached }] (Zwischenziele), gestrichelt in der Textfarbe;
	 * nur im sichtbaren Bereich, Beschriftung links über der Linie, entfällt, wo sie eine andere überdecken würde.
	 */
	let { points, label, unit = '', fmt = (v) => String(v), yMin = null, yMax = null, trend = null, goal = null, trendLabel = 'Mittel', marks = [] } = $props();

	let w = $state(340);
	let active = $state(null);
	const H = 210;
	const P = { l: 40, r: 16, t: 14, b: 28 };

	const vals = $derived(points.concat(trend ?? []).map((p) => p.value));
	const lo = $derived(yMin ?? Math.min(0, ...vals));
	const hi = $derived(yMax ?? Math.max(1, ...vals, goal ?? 0));
	const ticks = $derived(yMax != null ? niceTicks(lo, hi, 5).filter((t) => t <= hi) : niceTicks(lo, hi));
	const top = $derived(ticks[ticks.length - 1]);
	const t0 = $derived(points.length ? points[0].date.getTime() : 0);
	const t1 = $derived(points.length ? points[points.length - 1].date.getTime() : 1);
	const x = (p) => (t1 === t0 ? (P.l + w - P.r) / 2 : P.l + ((p.date.getTime() - t0) / (t1 - t0)) * (w - P.l - P.r));
	const bottom = $derived(ticks[0]);
	const y = (v) => P.t + (1 - (v - bottom) / (top - bottom || 1)) * (H - P.t - P.b);
	const line = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
	const path = $derived(line(points));
	const trendPath = $derived(trend?.length > 1 ? line(trend) : '');
	const showGoal = $derived(goal != null && goal >= bottom && goal <= top);
	const MARK_GAP = 14; // Zeilenhöhe der Beschriftung (12 px Schrift)
	const markLines = $derived.by(() => {
		const placed = showGoal ? [y(goal)] : [];
		return (marks || []).filter((m) => Number.isFinite(m.value) && m.value >= bottom && m.value <= top && m.value !== goal).map((m) => {
			const my = y(m.value);
			const room = my - P.t >= MARK_GAP && placed.every((py) => Math.abs(py - my) >= MARK_GAP);
			if (room) placed.push(my);
			return { ...m, y: my, text: room };
		});
	});
	const dotR = $derived(points.length > 60 ? 2.5 : trend ? 3 : 4);
	const xLabels = $derived(points.length > 1 ? [points[0], points[points.length - 1]] : points);

	function pick(e) {
		if (!points.length) return;
		const r = e.currentTarget.getBoundingClientRect();
		const px = e.clientX - r.left;
		let best = 0;
		points.forEach((p, i) => { if (Math.abs(x(p) - px) < Math.abs(x(points[best]) - px)) best = i; });
		active = best;
	}
	function key(e) {
		if (!points.length) return;
		if (e.key === 'ArrowRight') active = Math.min(points.length - 1, (active ?? -1) + 1);
		else if (e.key === 'ArrowLeft') active = Math.max(0, (active ?? points.length) - 1);
		else if (e.key === 'Escape') active = null;
		else return;
		e.preventDefault();
	}
	const tipLeft = $derived(active == null ? 0 : Math.min(Math.max(x(points[active]) - 70, 0), w - 140));
</script>

<div class="chart" bind:clientWidth={w}>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<svg
		width={w}
		height={H}
		role="img"
		aria-label={label}
		tabindex="0"
		onpointerdown={pick}
		onpointermove={pick}
		onpointerleave={(e) => e.pointerType === 'mouse' && (active = null)}
		onkeydown={key}
		onblur={() => (active = null)}
	>
		{#each ticks as t (t)}
			<line class="gridline" x1={P.l} x2={w - P.r} y1={y(t)} y2={y(t)} />
			<text class="ax" x={P.l - 6} y={y(t) + 4} text-anchor="end">{fmt(t)}</text>
		{/each}
		{#each xLabels as p, i (i)}
			<text class="ax" x={x(p)} y={H - 8} text-anchor={points.length > 1 ? (i ? 'end' : 'start') : 'middle'}>{fmtShort(p.date)}</text>
		{/each}
		{#if active != null}
			<line class="cross" x1={x(points[active])} x2={x(points[active])} y1={P.t} y2={H - P.b} />
		{/if}
		{#each markLines as mk (mk.value)}
			<line class="mark" class:reached={mk.reached} x1={P.l} x2={w - P.r} y1={mk.y} y2={mk.y} />
			{#if mk.text}<text class="marktx" x={P.l + 4} y={mk.y - 6}>{mk.label}</text>{/if}
		{/each}
		{#if showGoal}
			<line class="goal" x1={P.l} x2={w - P.r} y1={y(goal)} y2={y(goal)} />
			<text class="goaltx" x={P.l + 4} y={y(goal) - 6}>Ziel {fmt(goal)}{unit ? ` ${unit}` : ''}</text>
		{/if}
		{#if trendPath}
			<path class="line raw" d={path} />
			<path class="line" d={trendPath} />
		{:else}
			<path class="line" d={path} />
		{/if}
		{#each points as p, i (i)}
			<circle class="dot" class:pending={p.pending} class:faint={!!trendPath} class:on={i === active} cx={x(p)} cy={y(p.value)} r={i === active ? 6 : dotR} />
		{/each}
		{#if points.length}
			{@const last = trendPath ? trend[trend.length - 1] : points[points.length - 1]}
			<text class="end" x={Math.min(x(last), w - P.r)} y={y(last.value) - 12} text-anchor="end">{fmt(last.value)}{unit ? ` ${unit}` : ''}</text>
		{/if}
	</svg>
	{#if active != null}
		{@const p = points[active]}
		<div class="tip" style="left:{tipLeft}px" role="status">
			<b>{fmt(p.value)}{unit ? ` ${unit}` : ''}</b>
			{#if trend?.[active]}<span>{trendLabel} {fmt(trend[active].value)}{unit ? ` ${unit}` : ''}</span>{/if}
			<span>{p.date.toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit' })}</span>
			{#if p.pending}<span class="pend">noch nicht hochgeladen</span>{/if}
		</div>
	{/if}
</div>

<style>
	.chart { position: relative; width: 100%; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
	svg { display: block; overflow: visible; outline-offset: 4px; border-radius: var(--radius-control); }
	svg:focus-visible { outline-width: 2px; }
	.gridline { stroke: var(--line); stroke-width: 1; }
	.ax { fill: var(--mute); font: 12px var(--font-sans); font-variant-numeric: tabular-nums; }
	.end { fill: var(--ink); font: 600 13px var(--font-sans); }
	.line { fill: none; stroke: var(--c-line); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
	.dot { fill: var(--c-line); stroke: var(--card); stroke-width: 2; }
	.dot.pending { fill: var(--card); stroke: var(--c-line); }
	.line.raw { stroke-width: 1; opacity: .35; }
	.dot.faint:not(.on) { fill: color-mix(in oklch, var(--c-line) 45%, var(--card)); stroke-width: 1; }
	.goal { stroke: var(--success); stroke-width: 1.5; stroke-dasharray: 5 4; }
	.goaltx { fill: var(--success-ink); font: 600 12px var(--font-sans); }
	.mark { stroke: var(--foreground); stroke-width: 1.5; stroke-dasharray: 4 4; opacity: .7; }
	.marktx { fill: var(--foreground); font: 600 12px var(--font-sans); paint-order: stroke; stroke: var(--card); stroke-width: 3px; stroke-linejoin: round; }
	.cross { stroke: var(--mute); stroke-width: 1; }
	.tip {
		position: absolute; top: -8px; width: 140px; transform: translateY(-100%); pointer-events: none;
		background: var(--ink); color: var(--bg); border-radius: var(--radius-control); padding: 6px 10px; font-size: 13px; line-height: 1.35;
		display: grid; box-shadow: 0 4px 14px var(--shadow-strong);
	}
	.tip b { font-size: 16px; }
	.pend { opacity: .8; }
</style>
