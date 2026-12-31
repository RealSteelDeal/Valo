<script>
	// Überblick für einen gewählten Zeitraum (Paket 3, 24. 12. 2026): frühere Woche, Monat oder Jahr. Die laufende Woche
	// zeigt die Seite selbst (Serie, „Deine Zahlen“, Erfolge beziehen sich auf heute).
	import Dots from './Dots.svelte';
	import { serverDate } from './dates.js';
	import { weekSummary, weekStart } from './stats.js';
	import { TREND_LEAD, dayTotals, sumDays, metWeeks, yearGrid, monthRows, weeksOfMonth } from './period.js';
	import { periodFrom } from './backTarget.js';
	import { weekRings } from './today.js';
	import { entriesVolume, avgVolume, volumeRows } from './volume.js';
	import { fmtNum } from './chart.js';
	import { NBSP, times } from './format.js';
	import { routineLabel } from './routineName.js';
	import { activityLabel } from './activity.js';
	import { MONTH_NAMES } from './monthStats.js';
	import WeekRings from './WeekRings.svelte';
	import KpiRow from './KpiRow.svelte';
	import MonthCalendar from './MonthCalendar.svelte';
	import YearHeatmap from './YearHeatmap.svelte';
	import LoadTrend from './LoadTrend.svelte';
	import WeekTable from './WeekTable.svelte';
	import VolumeTable from './VolumeTable.svelte';
	import Disclosure from './Disclosure.svelte';
	import KindIcon from './KindIcon.svelte';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import Table from '@lucide/svelte/icons/table';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';

	let { range, entries = [], activities = [], goal, exercises = [], first = null, now = new Date(), pauseDay = () => null, onopen, onbrisk = () => {} } = $props();

	const LOAD_WEEKS = 12;
	const parse = (v) => (v instanceof Date ? v : serverDate(v));
	const nowStart = $derived(weekStart(now));
	const firstWeek = $derived(first ? weekStart(first) : null);
	const totals = $derived(dayTotals(entries, activities));
	// `weekSummary` für eine Liste von Montagen (bis zur laufenden Woche, ab der Woche der ersten Einheit)
	const summaryOf = (mondays) => {
		const list = mondays.filter((mo) => mo <= nowStart && (!firstWeek || mo >= firstWeek));
		if (!list.length) return [];
		const span = Math.round((list.at(-1) - list[0]) / (7 * 864e5)) + 1;
		return weekSummary(entries, { goal, now: list.at(-1), weeks: span, activities });
	};
	const weeks = $derived(summaryOf(range.weeks));
	// Wochen vor der ersten gezeigten, nur für den „Ø 4 Wochen“
	const leadOf = (mo) => Array.from({ length: TREND_LEAD }, (_, i) => new Date(mo.getFullYear(), mo.getMonth(), mo.getDate() - 7 * (TREND_LEAD - i)));
	// Trainingslast: Woche und Monat die zwölf Wochen bis zur letzten des Zeitraums, das Jahr alle seine Wochen
	const loadWeeks = $derived.by(() => {
		if (range.kind === 'jahr') return summaryOf([...leadOf(range.weeks[0]), ...range.weeks]);
		const last = [...range.weeks].reverse().find((mo) => mo <= nowStart) || nowStart;
		return weekSummary(entries, { goal, now: last, weeks: LOAD_WEEKS + TREND_LEAD, activities }).filter((k) => !firstWeek || k.start >= firstWeek);
	});
	const loadFrom = $derived(range.kind === 'jahr' ? range.weeks[0] : loadWeeks.at(-LOAD_WEEKS)?.start ?? loadWeeks[0]?.start ?? null);
	const sum = $derived(sumDays(totals, range.start, range.end));
	const met = $derived(metWeeks(weeks, nowStart));
	const inRange = (v) => { const d = parse(v); return d >= range.start && d < range.end; };
	const dayWord = (d) => d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });

	// Zurück führt aus einer Einheit wieder in den gezeigten Zeitraum
	const here = $derived(periodFrom(range.kind, range.key));
	// Zeilen wie in der Einheiten-Liste: Kalender und Liste der Woche führen zur Einheit bzw. Aktivität
	const rows = $derived([
		...entries.map((e) => ({
			started: parse(e.started), kind: e.kind, pending: e.pending, name: e.name, duration: e.duration,
			z2: (e.cardio || []).reduce((a, c) => a + (Number(c.minutes) || 0), 0),
			href: `/einheiten/bearbeiten?${e.pending ? 'pending' : 'id'}=${encodeURIComponent(e.id)}&${here}`
		})),
		...activities.map((a) => ({
			started: parse(a.started), duration: a.duration, act: { type: a.type, duration_min: a.duration, intensity: a.intensity, pending: a.pending },
			href: `/koerper/aktivitaet?${a.pending ? 'pending' : 'id'}=${encodeURIComponent(a.id)}&${here}`
		}))
	].sort((a, b) => a.started - b.started));
	const weekRows = $derived(range.kind === 'woche' ? rows.filter((r) => inRange(r.started)) : []);

	const kpis = $derived.by(() => {
		if (range.kind === 'woche') {
			const w = weeks[0];
			if (!w) return [];
			return [
				{ key: 'kraft', label: 'Kraft', value: String(w.kraft), lines: w.kraftSoll ? [`von ${w.kraftSoll}`] : [] },
				{ key: 'ausdauer', label: 'Ausdauer', value: fmtNum(w.zone2, 0), unit: `${NBSP}min`, lines: [...(w.soll ? [`von ${w.soll}${NBSP}min`] : []), ...(w.extra || w.outside ? [{ text: w.extra ? 'zügig ×2' : 'mit Aktivitäten', info: { label: w.extra ? 'Warum: zügig doppelt' : 'Warum: mit Aktivitäten', onclick: () => onbrisk(w) } }] : [])] }
			];
		}
		return [
			{ key: 'einheiten', label: 'Einheiten', value: String(sum.sessions), lines: sum.kraft ? [`davon ${times(sum.kraft, 'Kraft')}`] : [] },
			{ key: 'ausdauer', label: 'Ausdauer', value: fmtNum(sum.ausdauer, 0), unit: `${NBSP}min` },
			...(met.of ? [{ key: 'soll', label: 'Soll erreicht', value: String(met.met), lines: [`von ${met.of}${NBSP}Wochen`] }] : [])
		];
	});
	const empty = $derived(range.kind === 'woche' ? !weekRows.length : !sum.sessions && !rows.some((r) => r.act && inRange(r.started)));
	const emptyText = $derived(range.kind === 'woche' ? 'Keine Einheit in dieser Woche.' : range.kind === 'monat' ? `Keine Einheit im ${MONTH_NAMES[range.start.getMonth()]}.` : `Keine Einheit im Jahr ${range.title}.`);

	// Jahr: Raster und Monatstabelle (Text-Alternative zum Jahresbild, immer sichtbar)
	const year = $derived(range.start.getFullYear());
	const grid = $derived(range.kind === 'jahr' ? yearGrid(year, totals, now) : null);
	const months = $derived(range.kind === 'jahr' ? monthRows(year, totals, { now, weeksOf: (y, m) => summaryOf(weeksOfMonth(y, m)) }).filter((r) => !first || r.key >= `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`) : []);
	const heatSummary = $derived(`${year}: ${sum.sessions} ${sum.sessions === 1 ? 'Einheit' : 'Einheiten'} an ${sum.days} ${sum.days === 1 ? 'Tag' : 'Tagen'}`);

	// Frühere Woche: Sätze je Muskelgruppe ohne Soll (was damals in den Routinen stand, ist nicht gespeichert, A7)
	const volume = $derived.by(() => {
		if (range.kind !== 'woche') return null;
		const ist = entriesVolume(entries, exercises, { from: range.start, to: range.end });
		const avg = avgVolume(entries, exercises, { now: range.start });
		return { rows: volumeRows({ ist, avg }), labels: { name: 'Muskelgruppe', ist: `KW${NBSP}${weeks[0]?.week ?? ''}`, avg: `Ø ${avg.weeks || 4} Wo. davor` } };
	});
	const monthProp = $derived.by(() => { const y = range.start.getFullYear(), m = range.start.getMonth(); return { y, m }; });
	const rowName = (r) => (r.act ? activityLabel(r.act.type) : routineLabel(r.name));
	const loadNow = $derived(weeks.reduce((a, k) => a + (k.load || 0), 0));
</script>

<div class="pview" data-testid="period-view" data-kind={range.kind}>
	{#if empty && range.kind !== 'monat'}
		<p class="none" data-testid="period-empty">{emptyText}</p>
	{:else}
		<section class="card pk" data-testid="period-kpis">
			{#if range.kind === 'woche' && weeks[0]}
				<div class="whead">
					<WeekRings rings={weekRings(weeks[0]) || { kraft: 0, ausdauer: 0, met: false }} show={false} draw={false} />
					<KpiRow items={kpis} />
				</div>
			{:else if empty}
				<p class="none in" data-testid="period-empty">{emptyText}</p>
			{:else}
				<KpiRow items={kpis} />
			{/if}
		</section>

		{#if range.kind === 'woche'}
			<section class="card wlist" data-testid="period-sessions">
				<ul>
					{#each weekRows as r (r.href)}
						<li><a href={r.href}>
							<KindIcon kind={r.act ? 'outside' : r.kind} type={r.act?.type} size="sm" />
							<span class="wl">
								<span class="wn">{rowName(r)}</span>
								<span class="ws"><Dots parts={[dayWord(r.started), r.duration ? `${fmtNum(r.duration, 0)}\u00a0min` : '', r.act ? 'sonstige Aktivität' : '']} /></span>
							</span>
							{#if r.pending || r.act?.pending}<CloudUpload class="wpend" role="img" aria-label="noch nicht hochgeladen" />{/if}
							<ChevronRight class="wchev" aria-hidden="true" />
						</a></li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if range.kind === 'monat'}
			<MonthCalendar {rows} {now} {pauseDay} month={monthProp} from={here} />
		{/if}

		{#if range.kind === 'jahr'}
			<section class="card yr">
				<h3 class="ct">Trainingstage</h3>
				<YearHeatmap {grid} {year} summary={heatSummary} firstMonth={first && first.getFullYear() === year ? first.getMonth() : 0} lastMonth={year < now.getFullYear() ? 11 : now.getMonth()} onmonth={(m) => onopen('monat', `${year}-${String(m + 1).padStart(2, '0')}`)} />
				<div class="mtable">
					<table data-testid="year-months" aria-label="Monate {year}">
						<thead><tr><th scope="col">Monat</th><th scope="col">Einheiten</th><th scope="col">Kraft</th><th scope="col">Ausdauer</th><th scope="col">Soll</th></tr></thead>
						<tbody>
							{#each [...months].reverse() as r (r.key)}
								<tr>
									<td><button type="button" class="mlink" aria-label="{r.label}: Monat ansehen" onclick={() => onopen('monat', r.key)}>{r.label}</button></td>
									<td>{r.sessions}</td>
									<td>{r.kraft}</td>
									<td>{fmtNum(r.ausdauer, 0)}&nbsp;min</td>
									<td>{r.of ? `${r.met}/${r.of}` : '–'}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p class="tnote">Soll: Wochen mit erreichtem Soll von allen Wochen des Monats.</p>
			</section>
		{/if}

		<div class="tl-acc pacc">
			{#if volume && volume.rows.some((r) => r.ist > 0 || r.avg > 0)}
				{#snippet volTeaser()}Erfasste Arbeitssätze dieser Woche{/snippet}
				<Disclosure variant="teaser" icon={Dumbbell} title="Sätze je Muskelgruppe" teaser={volTeaser}>
					<VolumeTable rows={volume.rows} cols={['ist', 'avg']} labels={volume.labels} />
				</Disclosure>
			{/if}
			{#snippet loadTeaser()}{#if loadNow}{range.kind === 'woche' ? 'In dieser Woche' : range.kind === 'monat' ? `KW${NBSP}${weeks[0]?.week}–${weeks.at(-1)?.week}` : `Wochen ${year}`}{' '}<b>{fmtNum(loadNow, 0)}</b>{:else}Keine Einheit mit Anstrengungsangabe{/if}{/snippet}
			<Disclosure variant="teaser" class="load" icon={Gauge} title="Trainingslast" teaser={loadTeaser}>
				<LoadTrend weeks={loadWeeks} from={loadFrom} {nowStart} label={range.kind === 'jahr' ? `Trainingslast pro Woche ${year}` : `Trainingslast der ${loadWeeks.filter((k) => k.start >= loadFrom).length} Wochen bis KW ${loadWeeks.at(-1)?.week ?? ''}`} />
				<Disclosure class="info" variant="info" summary="Was ist Trainingslast?">
					<p class="tnote">Anstrengung (1–10) × Dauer in Minuten, summiert pro Woche (Session-RPE nach Foster). Eine relative Zahl: nur mit deinen eigenen Wochen vergleichen. Die App bewertet hohe oder niedrige Wochen nicht. Einheiten ohne Angabe zählen nicht.</p>
				</Disclosure>
			</Disclosure>
			{#if range.kind === 'monat' && weeks.length}
				{#snippet weeksTeaser()}<b>{weeks.length}</b>{' '}{weeks.length === 1 ? 'Woche' : 'Wochen'}{#if range.sub}{' · '}{range.sub}{/if}{/snippet}
				<Disclosure variant="teaser" icon={Table} title="Wochen im Detail" teaser={weeksTeaser}>
					<WeekTable {weeks} />
					<p class="tnote">Eine Woche zählt zu dem Monat, in dem ihr Donnerstag liegt.</p>
				</Disclosure>
			{/if}
		</div>
	{/if}
</div>

<style>
	section, .pacc { margin-top: var(--section-gap); }
	.none { margin: var(--section-gap) 0 0; color: var(--muted-foreground); font-size: var(--fs-base); }
	.none.in { margin: 0; }
	.whead { display: flex; align-items: center; gap: 12px; }
	.whead :global(.tl-kpis) { flex: 1; min-width: 0; }
	.wlist { padding-block: 4px; }
	.wlist ul { list-style: none; margin: 0; padding: 0; }
	.wlist li + li { border-top: 1px solid var(--border); }
	.wlist a { display: flex; align-items: center; gap: 12px; min-height: 56px; color: var(--foreground); text-decoration: none; }
	.wl { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.wn { font-size: var(--fs-base); font-weight: 600; overflow-wrap: anywhere; }
	.ws { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.wlist :global(.wchev) { flex: none; width: 18px; height: 18px; color: var(--info-ink); }
	.wlist :global(.wpend) { flex: none; width: 16px; height: 16px; color: var(--muted-foreground); }
	.ct { margin: 0; font-size: var(--card-title-size); }
	.mtable { margin-top: 12px; overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
	th { text-align: left; font-weight: 600; color: var(--muted-foreground); font-size: var(--fs-xs); padding: 6px 4px 6px 0; border-bottom: 1px solid var(--border); }
	td { padding: 0 4px 0 0; border-bottom: 1px solid var(--border); white-space: nowrap; }
	.mlink { min-height: 44px; min-width: 44px; padding: 0; border: 0; background: transparent; font: inherit; font-weight: 600; color: var(--info-ink); text-align: left; text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--border); }
	.tnote { margin: 8px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted-foreground); }
	.pacc > :global(details.disclosure) { margin-top: 0; }
</style>
