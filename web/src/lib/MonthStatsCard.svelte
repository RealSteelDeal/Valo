<!--
	Karte „Deine Zahlen“ im Verlauf (Statistik, Wahl des Nutzers 18. 12. 2026: Variante B „Monate im Vergleich“).
	Oben groß der Schnitt pro Woche (ab 4 abgeschlossenen Wochen, sonst die Einheiten des Monats), darunter bis zu sechs
	Monate als Säulen (laufender Monat schraffiert mit „läuft“, am Vormonat eine Marke bis zum gleichen Tag, Ø-Linie der
	ganzen Monate), drei Kennzahlen und „Mehr Zahlen“ (Ebene 2). Trainersatz (T1) nur, wenn der Monat vorn liegt und
	`show` (Erfolge zeigen) gilt; sonst kein Satz, der Vergleich steht als Zahl da. Sonstige Aktivitäten zählen nicht.
	Bewegung (Wahl Tiefe/Scrollen 18. 12. 2026 „Zeichnen und Zählen“): kommt die Karte ins Bild, wachsen die Säulen
	nacheinander, die Ø-Linie zeichnet sich, die große Zahl zählt; einmal je Aufruf, reduziert alles stehend.
-->
<script>
	import { onMount } from 'svelte';
	import KpiRow from './KpiRow.svelte';
	import Disclosure from './Disclosure.svelte';
	import { fmtNum } from './chart.js';
	import { countUp, reducedMotion } from './motion.js';
	import { monthStats, compareText, aheadText, daysText, einheiten, MONTH_NAMES, MONTH_SHORT } from './monthStats.js';
	import List from '@lucide/svelte/icons/list';

	// `show` = Trainersatz erlaubt („Erfolge zeigen“ und nicht gedämpft, entscheidet der Aufrufer)
	let { entries = [], weeks = [], paused = () => false, show = true, now = new Date(), class: cls = '' } = $props();

	const NB = '\u00a0';
	const dateText = (d) => (d ? `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}` : '');
	const s = $derived(monthStats(entries, { now, weeks, paused }));
	const cmpLine = $derived(s.cur ? compareText(s.compare) : '');
	const coachLine = $derived(show && s.weekly ? aheadText(s.cur, s.compare, now) : '');
	const hero = $derived.by(() => {
		if (s.weekly) return { value: fmtNum(s.weekly.avg, 1), to: s.weekly.avg, digits: 1, lines: ['Einheiten pro Woche', `Ø der letzten ${s.weekly.weeks}${NB}Wochen`] };
		if (s.cur) return { value: String(s.cur), to: s.cur, digits: 0, lines: [`${s.cur === 1 ? 'Einheit' : 'Einheiten'} im ${s.name}`, 'bis heute'] };
		return { value: String(s.total), to: s.total, digits: 0, lines: [s.total === 1 ? 'Einheit' : 'Einheiten', `seit ${dateText(s.since)}`] };
	});

	// Säulen: Höhe in px über einer festen Fläche (G), damit Beschriftung und Ø-Linie nicht kollidieren
	const PLOT = 112;
	const scale = $derived(Math.max(4, ...s.months.map((x) => x.n)));
	const prevIdx = $derived(s.months.length - 2);
	const tick = $derived(s.cur > 0 && s.compare.known && prevIdx >= 0 && s.months[prevIdx].n > 0 ? s.compare.n / s.months[prevIdx].n : null);
	const chartLabel = $derived(`Einheiten je Monat: ${s.months.map((x) => `${MONTH_NAMES[x.m]} ${x.n}${x.cur ? ' (läuft)' : ''}`).join(', ')}`);

	const kpis = $derived([
		s.cur && { key: 'zeit', label: 'Zeit gesamt', value: fmtNum(s.hours, 1), unit: `${NB}h`, lines: [s.name] },
		s.cur && { key: 'dauer', label: 'Ø Dauer', value: fmtNum(s.duration, 0), unit: `${NB}min`, lines: ['je Einheit'] },
		// „Woche geschafft“ = Kraft und Ausdauer (wie Start und Feier), anders als die Serie (nur Kraft)
		s.soll && { key: 'soll', label: 'Woche geschafft', value: String(s.soll.met), unit: `${NB}von ${s.soll.of}`, lines: ['Wochen'] }
	].filter(Boolean));

	const moreRows = $derived([
		s.cur && { label: 'Arbeitssätze', sub: s.name, value: String(s.sets) },
		// nur die Minuten der Einheiten, ohne sonstige Aktivitäten und ohne „zügig ×2“: deshalb nicht bloß „Ausdauer“
		s.cur && s.cardio > 0 && { label: 'Ausdauer im Studio', sub: `${s.name}, mit Aufwärmen und Cool-down`, value: `${s.cardio}${NB}min` },
		s.weekly && s.days.length && { label: 'Meist trainiert', sub: `letzte ${s.weekly.weeks}${NB}Wochen`, value: daysText(s.days) },
		// steht dieselbe Zahl schon groß oben (erste Einheit im laufenden Monat), nicht noch einmal
		s.total > s.cur && hero.value !== String(s.total) && { label: 'Seit Beginn', sub: `seit ${dateText(s.since)}`, value: einheiten(s.total) }
	].filter(Boolean));

	let root = $state();
	let heroEl = $state();
	let armed = $state(false);
	let go = $state(false);
	onMount(() => {
		// Hinweis am Monatsanfang auf Start führt hierher (/verlauf#deine-zahlen): die Karte kommt erst mit den Daten
		if (location.hash === '#deine-zahlen') root?.scrollIntoView({ block: 'start' });
		if (reducedMotion() || typeof IntersectionObserver !== 'function') return;
		armed = true;
		let counting;
		const io = new IntersectionObserver((list) => {
			if (!list.some((x) => x.isIntersecting)) return;
			io.disconnect();
			go = true;
			if (heroEl) counting = countUp(heroEl, { to: hero.to, digits: hero.digits, format: (v) => fmtNum(v, hero.digits) });
		}, { threshold: 0.35 });
		if (root) io.observe(root);
		return () => { io.disconnect(); counting?.destroy?.(); };
	});
</script>

{#if s.total}
<section class="card mstats {cls}" class:armed class:go bind:this={root} id="deine-zahlen" aria-labelledby="mstats-title" data-testid="month-stats">
	<h2 id="mstats-title">Deine Zahlen</h2>
	<div class="hero">
		{#key hero.value}<b class="hn" bind:this={heroEl} data-testid="month-hero">{hero.value}</b>{/key}
		<span class="hs">{#each hero.lines as l, i (i)}<span>{l}</span>{/each}</span>
	</div>
	{#if !s.weekly}<p class="note">Ab 4{NB}Wochen steht hier dein Schnitt pro Woche.</p>{/if}
	{#if coachLine}<p class="coach" data-testid="month-coach">{coachLine}</p>{/if}

	{#if s.months.length > 1}
		<p class="mtitle">Einheiten je Monat</p>
		<div class="chart" role="img" aria-label={chartLabel}>
			<div class="plot" style:height="{PLOT + 18}px">
				{#each s.months as x, i (`${x.y}-${x.m}`)}
					<div class="col" style:--i={i}>
						<span class="val" aria-hidden="true">{x.n}</span>
						<span class="bar" class:cur={x.cur} style:height="{Math.max(2, (x.n / scale) * PLOT)}px">
							{#if i === prevIdx && tick != null}<span class="tick" style:bottom="{tick * 100}%"></span>{/if}
						</span>
					</div>
				{/each}
				{#if s.monthAvg != null}<span class="avg" style:bottom="{(s.monthAvg / scale) * PLOT}px"></span>{/if}
			</div>
			<div class="axis" aria-hidden="true">
				{#each s.months as x (`${x.y}-${x.m}`)}<span class:on={x.cur}>{MONTH_SHORT[x.m]}{#if x.cur}<small>läuft</small>{/if}</span>{/each}
			</div>
		</div>
		{#if (tick != null && cmpLine) || s.monthAvg != null}
			<ul class="legend">
				{#if tick != null && cmpLine}<li><i class="lt"></i><span data-testid="month-compare">{cmpLine}</span></li>{/if}
				{#if s.monthAvg != null}<li><i class="la"></i>Ø {einheiten(Math.round(s.monthAvg))} je Monat</li>{/if}
			</ul>
		{/if}
	{:else if cmpLine}
		<p class="cmp" data-testid="month-compare">{cmpLine}</p>
	{/if}

	{#if kpis.length}<KpiRow items={kpis} class="mkpis" />{/if}

	{#if moreRows.length > 1}
		<!-- Teaser: „Seit Beginn“, sonst die erste Zeile; sie steht dann nicht noch einmal im Inhalt -->
		{@const lead = moreRows.at(-1)}
		{#snippet moreTeaser()}{lead.label} <b>{lead.value}</b>{/snippet}
		<Disclosure variant="teaser" class="mmore" id="mehr-zahlen" icon={List} title="Mehr Zahlen" teaser={moreTeaser}>
			<ul class="rows">
				{#each moreRows.slice(0, -1) as r (r.label)}
					<li><span class="rl">{r.label}<small>{r.sub}</small></span><span class="rv">{r.value}</span></li>
				{/each}
			</ul>
		</Disclosure>
	{/if}
</section>
{/if}

<style>
	.mstats { margin-top: var(--section-gap); }
	.mstats h2 { margin: 0; font: var(--card-title-weight) var(--card-title-size) var(--card-title-font); text-transform: var(--card-title-case); letter-spacing: var(--card-title-tracking); }
	.hero { display: flex; align-items: center; gap: 12px; margin-top: 8px; }
	.hn { font-family: var(--num-font); font-weight: var(--num-weight); letter-spacing: var(--num-tracking); font-size: var(--num-lg); line-height: 1; font-variant-numeric: tabular-nums; color: var(--foreground); }
	.hs { display: flex; flex-direction: column; font-size: var(--fs-md); line-height: 1.3; color: var(--muted-foreground); }
	.hs span:first-child { color: var(--foreground); font-weight: 600; }
	.note, .cmp { margin: 8px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.coach { margin: 10px 0 0; font-size: var(--fs-xl); font-weight: 600; line-height: 1.35; color: var(--foreground); }
	.mtitle { margin: 16px 0 6px; font-size: var(--fs-sm); font-weight: 600; color: var(--muted-foreground); }
	.plot { position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; align-items: end; }
	.col { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; min-width: 0; height: 100%; }
	.val { position: relative; z-index: 1; padding: 1px 3px; border-radius: var(--radius-control); background: var(--card); font-size: var(--fs-xs); font-weight: 600; line-height: 1; margin-bottom: 3px; font-variant-numeric: tabular-nums; color: var(--muted-foreground); }
	.bar { position: relative; display: block; width: 100%; max-width: 36px; border-radius: var(--radius-control) var(--radius-control) 0 0; background: var(--muted-foreground); opacity: 0.55; transform-origin: bottom; }
	.bar.cur { opacity: 1; background: repeating-linear-gradient(135deg, var(--primary) 0 4px, var(--primary-soft) 4px 8px); border: 1px solid var(--primary); }
	.tick { position: absolute; left: -3px; right: -3px; height: 0; border-top: 2px solid var(--foreground); }
	.avg { position: absolute; left: 0; right: 0; height: 0; border-top: 2px dashed var(--muted-foreground); transform-origin: left; pointer-events: none; }
	.axis { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; margin-top: 4px; }
	.axis span { display: flex; flex-direction: column; align-items: center; font-size: var(--fs-xs); line-height: 1.2; color: var(--muted-foreground); white-space: nowrap; }
	.axis span.on { color: var(--primary-ink); font-weight: 600; }
	.axis small { font-size: var(--fs-xs); font-weight: 500; }
	.legend { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.legend li { display: inline-flex; align-items: center; gap: 6px; }
	.legend i { display: inline-block; width: 14px; height: 0; }
	.legend .lt { border-top: 2px solid var(--foreground); }
	.legend .la { border-top: 2px dashed var(--muted-foreground); }
	.mstats :global(.mkpis) { margin-top: 14px; }
	.mstats :global(.mmore) { margin-top: 12px; }
	.rows { list-style: none; margin: 0; padding: 0; }
	.rows li { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: var(--row-min-sub); border-top: 1px solid var(--border); }
	.rows li:first-child { border-top: 0; }
	.rl { display: flex; flex-direction: column; font-size: var(--fs-base); }
	.rl small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.rv { font-size: var(--fs-base); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
	@media (prefers-reduced-motion: no-preference) {
		.armed .bar { transform: scaleY(0); }
		.armed .avg, .armed .legend, .armed .val { opacity: 0; }
		.armed.go .bar { transform: none; transition: transform var(--dur-slow) var(--ease-out) calc(var(--i) * 60ms); }
		.armed.go .val { opacity: 1; transition: opacity var(--dur-base) var(--ease-out) calc(var(--i) * 60ms + 200ms); }
		.armed.go .avg { opacity: 1; animation: mdraw var(--dur-slow) var(--ease-out) 450ms backwards; transition: opacity 0s linear 450ms; }
		.armed.go .legend { opacity: 1; transition: opacity var(--dur-base) var(--ease-out) 600ms; }
	}
	@keyframes mdraw { from { transform: scaleX(0); } }
</style>
