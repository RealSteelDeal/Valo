<script>
	import { niceTicks, fmtShort } from './chart.js';

	/**
	 * points: [{ date: Date, value: number, pending?: boolean }]
	 * trend: optional gleiche Länge/Daten wie points (z. B. 7-Tage-Mittel) – dann ist diese Linie die
	 * Hauptlinie, die Einzelwerte bleiben als Punkte. goal: optionale Ziellinie (gestrichelt).
	 * trendDashed: Die Einzelwerte bleiben die Hauptlinie, `trend` liegt gestrichelt darüber und darf weniger Punkte haben
	 * (Trainingslast mit „Ø 4 Wochen“).
	 * marks: optionale Meilenstein-Linien [{ value, label, reached }] (Zwischenziele, höchstens zwei übergeben),
	 * gestrichelt in der Textfarbe; nur im sichtbaren Bereich. Beschriftung links über, sonst unter der Linie – je
	 * nachdem, wo sie weder Daten (Linien, Punkte, Endwert) noch andere Linien oder Beschriftungen berührt; sonst
	 * entfällt sie. Beschriftungen liegen über den Daten.
	 * reach: Werte, bis zu denen die Skala nach oben reicht, auch wenn kein Punkt dort liegt (nächstes Zwischenziel).
	 */
	let { points, label, unit = '', fmt = (v) => String(v), yMin = null, yMax = null, trend = null, goal = null, trendLabel = 'Mittel', trendDashed = false, marks = [], reach = [], xLabel = (p) => fmtShort(p.date) } = $props();

	let w = $state(340);
	// `picked` merkt die Wahl, `active` gilt nur, solange es den Punkt noch gibt (Reihe kann kürzer werden)
	let picked = $state(null);
	const active = $derived(picked != null && picked < points.length ? picked : null);
	const H = 210;
	const P = { l: 40, r: 16, t: 26, b: 28 };

	const vals = $derived(points.concat(trend ?? []).map((p) => p.value));
	const lo = $derived(yMin ?? Math.min(0, ...vals));
	const hi = $derived(yMax ?? Math.max(1, ...vals, ...reach, goal ?? 0));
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
	const textW = (s) => s.length * 7; // 12 px, halbfett: etwa 7 px je Zeichen (lieber zu breit)
	// geschütztes Leerzeichen zwischen Zahl und Einheit (Texte in der App, B7)
	const unitText = (v) => `${fmt(v)}${unit ? `\u00a0${unit}` : ''}`;
	const mainTrend = $derived(!trendDashed && trend?.length > 1);
	const endPoint = $derived(mainTrend ? trend[trend.length - 1] : points[points.length - 1]);
	const trendAt = (p) => trend?.find((t) => +t.date === +p.date);
	// Rechteck schneidet Strecke (Liang–Barsky), mit 3 px Rand um den Text
	function hits(a, b, r) {
		let t0 = 0, t1 = 1;
		const dx = b.x - a.x, dy = b.y - a.y;
		for (const [p, q] of [[-dx, a.x - r.x0], [dx, r.x1 - a.x], [-dy, a.y - r.y0], [dy, r.y1 - a.y]]) {
			if (p === 0) { if (q < 0) return false; continue; }
			const t = q / p;
			if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
			if (t0 > t1) return false;
		}
		return true;
	}
	const markLines = $derived.by(() => {
		const pad = 3;
		const box = (x0, x1, y0, y1) => ({ x0: x0 - pad, x1: x1 + pad, y0: y0 - pad, y1: y1 + pad });
		const segs = [];
		for (const list of [points, trend?.length > 1 ? trend : []]) {
			const ps = list.map((p) => ({ x: x(p), y: y(p.value) }));
			ps.forEach((p, i) => segs.push([ps[i - 1] ?? p, p]));
		}
		const taken = [];
		if (endPoint) {
			const ex = Math.min(x(endPoint), w - P.r), ey = y(endPoint.value) - 12;
			taken.push(box(ex - textW(unitText(endPoint.value)), ex, ey - 12, ey + 3));
		}
		const lines = (marks || []).filter((m) => Number.isFinite(m.value) && m.value >= bottom && m.value <= top && m.value !== goal).map((m) => ({ ...m, y: y(m.value) }));
		const lineYs = lines.map((m) => m.y).concat(showGoal ? [y(goal)] : []);
		const free = (r) => r.y0 >= 0 && r.y1 <= H - P.b + pad
			&& !segs.some(([a, b]) => hits(a, b, r))
			&& !taken.some((t) => t.x0 < r.x1 && r.x0 < t.x1 && t.y0 < r.y1 && r.y0 < t.y1)
			&& !lineYs.some((ly) => ly > r.y0 && ly < r.y1);
		const spots = (ly, text) => {
			const x0 = P.l + 4, x1 = x0 + textW(text);
			return [{ ty: ly - 6, r: box(x0, x1, ly - 18, ly - 3) }, { ty: ly + 15, r: box(x0, x1, ly + 3, ly + 18) }];
		};
		// Das Ziel steht immer da (wie bisher über der Linie, wenn unten auch nichts frei ist).
		let goalTy = null;
		if (showGoal) {
			const c = spots(y(goal), `Ziel ${unitText(goal)}`);
			const spot = c.find((s) => free(s.r)) ?? c[0];
			taken.push(spot.r);
			goalTy = spot.ty;
		}
		const list = lines.map((m) => {
			const spot = spots(m.y, m.label).find((c) => free(c.r));
			if (spot) taken.push(spot.r);
			return { ...m, text: !!spot, ty: spot?.ty };
		});
		return { list, goalTy };
	});
	const dotR = $derived(points.length > 60 ? 2.5 : trend && !trendDashed ? 3 : 4);
	// erster und letzter Tag, dazwischen einer nahe der Mitte, wenn er neben beiden Platz hat (V-021)
	const xLabels = $derived.by(() => {
		if (points.length < 2) return points.map((p) => ({ p, at: 'middle' }));
		const a = points[0], b = points[points.length - 1];
		const mid = (x(a) + x(b)) / 2;
		const m = points.slice(1, -1).reduce((best, p) => (!best || Math.abs(x(p) - mid) < Math.abs(x(best) - mid) ? p : best), null);
		const fits = m && Math.abs(x(m) - mid) < (x(b) - x(a)) / 4 && x(b) - x(a) > 180;
		return [{ p: a, at: 'start' }, ...(fits ? [{ p: m, at: 'middle' }] : []), { p: b, at: 'end' }];
	});

	function pick(e) {
		if (!points.length) return;
		const r = e.currentTarget.getBoundingClientRect();
		const px = e.clientX - r.left;
		let best = 0;
		points.forEach((p, i) => { if (Math.abs(x(p) - px) < Math.abs(x(points[best]) - px)) best = i; });
		picked = best;
	}
	function key(e) {
		if (!points.length) return;
		if (e.key === 'ArrowRight') picked = Math.min(points.length - 1, (active ?? -1) + 1);
		else if (e.key === 'ArrowLeft') picked = Math.max(0, (active ?? points.length) - 1);
		else if (e.key === 'Escape') picked = null;
		else return;
		e.preventDefault();
	}
	// E6 c: Beim ersten Erscheinen zeichnet sich die Linie einmal (800 ms, stroke-dashoffset über pathLength = 1), die
	// Punkte folgen nacheinander; nicht beim Wechsel des Zeitraums und nicht bei neuen Daten (gleiche Instanz).
	// Reduziert sofort (CSS).
	let drawing = $state(false);
	let drawn = false;
	$effect(() => {
		if (drawn || !w || points.length < 2) return;
		drawn = true;
		drawing = true;
		setTimeout(() => (drawing = false), 1000); // ohne Aufräumen: ein späteres Messen (w) bricht es nicht ab
	});
	// Kurzfassung für Screenreader (V46): Zeitraum, letzter Wert, Spanne, Mittel und Ziel; einzelne Werte per Pfeiltasten
	const summary = $derived.by(() => {
		if (!points.length) return label;
		const v = points.map((p) => p.value);
		const first = points[0], last = points[points.length - 1];
		const parts = [
			points.length > 1 ? `${points.length} Werte vom ${fmtShort(first.date)} bis ${fmtShort(last.date)}` : `1 Wert am ${fmtShort(last.date)}`,
			`zuletzt ${unitText(last.value)}`,
			...(points.length > 1 ? [`niedrigster ${unitText(Math.min(...v))}`, `höchster ${unitText(Math.max(...v))}`] : []),
			...(trend?.length ? [`${trendLabel} zuletzt ${unitText(trend[trend.length - 1].value)}`] : []),
			...(goal != null ? [`Ziel ${unitText(goal)}`] : [])
		];
		return `${label}: ${parts.join(', ')}`;
	});
	const tipLeft = $derived(active == null ? 0 : Math.min(Math.max(x(points[active]) - 70, 0), w - 140));
</script>

<div class="chart" bind:clientWidth={w}>
	<!-- Diagramm als Bild mit Tastatur (tabindex, keydown) und Zeigen per Finger/Maus -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<svg
		class:draw={drawing}
		width={w}
		height={H}
		role="img"
		aria-label={summary}
		tabindex="0"
		onpointerdown={pick}
		onpointermove={pick}
		onpointerleave={(e) => e.pointerType === 'mouse' && (picked = null)}
		onkeydown={key}
		onblur={() => (picked = null)}
	>
		{#each ticks as t (t)}
			<line class="gridline" x1={P.l} x2={w - P.r} y1={y(t)} y2={y(t)} />
			<text class="ax" x={P.l - 6} y={y(t) + 4} text-anchor="end">{fmt(t)}</text>
		{/each}
		<!-- Einheit einmal über der Achse statt an jedem Wert -->
		{#if unit}<text class="ax" x="0" y={y(top) - 12}>{unit}</text>{/if}
		{#each xLabels as { p, at }, i (i)}
			<text class="ax" x={x(p)} y={H - 8} text-anchor={at}>{xLabel(p)}</text>
		{/each}
		{#if active != null}
			<line class="cross" x1={x(points[active])} x2={x(points[active])} y1={P.t} y2={H - P.b} />
		{/if}
		{#each markLines.list as mk, i (`${i}:${mk.value}`)}
			<line class="mark" class:reached={mk.reached} x1={P.l} x2={w - P.r} y1={mk.y} y2={mk.y} />
		{/each}
		{#if showGoal}
			<line class="goal" x1={P.l} x2={w - P.r} y1={y(goal)} y2={y(goal)} />
		{/if}
		<path class="line" class:raw={mainTrend} d={path} pathLength="1" />
		{#each points as p, i (i)}
			<circle class="dot" class:pending={p.pending} class:faint={mainTrend} class:on={i === active} cx={x(p)} cy={y(p.value)} r={i === active ? 6 : dotR} style:--d={drawing ? `${Math.round((800 * i) / points.length)}ms` : undefined} />
		{/each}
		<!-- Ø-Linie über den blassen Punkten, sonst verdecken sie sie (Korrektur B2, B31) -->
		{#if trendPath}<path class="line" class:avg={trendDashed} d={trendPath} pathLength={trendDashed ? undefined : 1} />{/if}
		{#if points.length}
			{@const last = endPoint}
			<text class="end" x={Math.min(x(last), w - P.r)} y={y(last.value) - 12} text-anchor="end">{unitText(last.value)}</text>
		{/if}
		{#each markLines.list as mk, i (`${i}:${mk.value}`)}
			{#if mk.text}<text class="marktx" x={P.l + 4} y={mk.ty}>{mk.label}</text>{/if}
		{/each}
		{#if showGoal}
			<text class="goaltx" x={P.l + 4} y={markLines.goalTy}>Ziel {unitText(goal)}</text>
		{/if}
	</svg>
	{#if active != null}
		{@const p = points[active]}
		<div class="tip" style="left:{tipLeft}px" role="status">
			<b>{unitText(p.value)}</b>
			{#if trendAt(p)}<span>{trendLabel} {unitText(trendAt(p).value)}</span>{/if}
			<span>{p.date.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' })}</span>
			{#if p.pending}<span class="pend">noch nicht hochgeladen</span>{/if}
		</div>
	{/if}
</div>

<style>
	.chart { position: relative; width: 100%; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
	svg { display: block; overflow: visible; outline-offset: 4px; border-radius: var(--radius-control); }
	svg:focus-visible { outline-width: 2px; }
	.gridline { stroke: var(--border); stroke-width: 1; }
	.ax { fill: var(--muted-foreground); font: var(--fs-xs) var(--font-sans); font-variant-numeric: tabular-nums; }
	/* Rand in --card wie die Linien-Beschriftungen: über einer Ziel- oder Zwischenziel-Linie lesbar (B31) */
	.end { fill: var(--foreground); font: 600 var(--fs-sm) var(--font-sans); paint-order: stroke; stroke: var(--card); stroke-width: 3px; stroke-linejoin: round; }
	.line { fill: none; stroke: var(--chart-1); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
	.dot { fill: var(--chart-1); stroke: var(--card); stroke-width: 2; }
	.dot.pending { fill: var(--card); stroke: var(--chart-1); }
	.line.raw { stroke-width: 1; opacity: .35; }
	.line.avg { stroke: var(--chart-trend); stroke-width: 2; stroke-dasharray: 5 4; }
	.dot.faint:not(.on) { fill: color-mix(in oklch, var(--chart-1) 45%, var(--card)); stroke-width: 1; }
	.goal { stroke: var(--success); stroke-width: 1.5; stroke-dasharray: 5 4; }
	.goaltx { fill: var(--success-ink); font: 600 var(--fs-xs) var(--font-sans); paint-order: stroke; stroke: var(--card); stroke-width: 3px; stroke-linejoin: round; }
	.mark { stroke: var(--foreground); stroke-width: 1.5; stroke-dasharray: 4 4; opacity: .7; }
	.marktx { fill: var(--foreground); font: 600 var(--fs-xs) var(--font-sans); paint-order: stroke; stroke: var(--card); stroke-width: 3px; stroke-linejoin: round; }
	.cross { stroke: var(--muted-foreground); stroke-width: 1; }
	.tip {
		position: absolute; top: -8px; width: 140px; transform: translateY(-100%); pointer-events: none;
		background: var(--foreground); color: var(--background); border-radius: var(--radius-control); padding: 6px 10px; font-size: var(--fs-sm); line-height: 1.35;
		display: grid; box-shadow: 0 4px 14px var(--shadow-strong);
	}
	.tip b { font-size: var(--fs-lg); }
	.pend { opacity: .8; }
	@keyframes line-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
	@keyframes dot-in { from { opacity: 0; } }
	.draw .line:not(.avg) { stroke-dasharray: 1; animation: line-draw 800ms var(--ease-out) backwards; }
	.draw .dot { animation: dot-in 200ms var(--ease-out) backwards; animation-delay: var(--d, 0ms); }
	@media (prefers-reduced-motion: reduce) {
		.draw .line:not(.avg), .draw .dot { animation: none; }
	}
</style>
