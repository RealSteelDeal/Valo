<script>
	// Monatskalender im Segment „Einheiten“ (L-W01, G38 A): gleiche Zeilen wie die Liste, also auch ohne Netz (L-V13).
	import { goto } from '$app/navigation';
	import { routineLabel } from '$lib/routineName.js';
	import { WEEKDAYS, monthGrid, dayMarks, monthLine, monthTitle, dayKey, dayLabel } from './monthCalendar.js';
	import { withFrom } from './backTarget.js';
	import { activityLabel } from './activity.js';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';

	import { reasonLabel } from './breakNotes.js';
	// pauseDay(dayKey) → { from, reason } | null: pausierte Tage gestreift (22. 12. 2026)
	// `month` ({ y, m }) von außen gesetzt (Zeitraum „Monat“ im Überblick): dann ohne eigene Kopfzeile zum Blättern und
	// ohne die Zeile mit den Summen (beides steht dort darüber); `from` = Herkunft für den Rückweg aus der Einheit.
	let { rows = [], now = new Date(), pauseDay = () => null, month = null, from = 'verlauf' } = $props();
	let ownY = $state(now.getFullYear());
	let ownM = $state(now.getMonth());
	const y = $derived(month ? month.y : ownY);
	const m = $derived(month ? month.m : ownM);
	let picked = $state('');
	// nur beim Wechsel des Monats schließen, nicht wenn dieselben Werte als neues Objekt kommen
	const monthKey = $derived(month ? `${month.y}-${month.m}` : '');
	$effect(() => { void monthKey; picked = ''; });
	const todayKey = dayKey(now);
	const marks = $derived(dayMarks(rows));
	const weeks = $derived(monthGrid(y, m));
	const line = $derived(monthLine(rows, y, m));
	const legend = $derived.by(() => {
		const list = [...marks].filter(([key]) => key.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`)).map(([, v]) => v);
		return [['k', 'Kraft', 'kraft'], ['a', 'Ausdauer', 'ausdauer'], ['o', 'Sonstige Aktivität', 'outside']].filter(([, , f]) => list.some((v) => v[f]));
	});
	const hasPause = $derived(weeks.flat().some((d) => d && pauseDay(dayKey(d))));
	const pickedMark = $derived(picked ? marks.get(picked) : null);
	const pickedPause = $derived(picked ? pauseDay(picked) : null);
	const pauseWord = (p) => reasonLabel(p.reason) || 'Pause';
	const atNow = $derived(y === now.getFullYear() && m === now.getMonth());

	function shift(dir) {
		const d = new Date(y, m + dir, 1);
		ownY = d.getFullYear();
		ownM = d.getMonth();
		picked = '';
	}
	function pick(d) {
		const k = dayKey(d);
		const mark = marks.get(k);
		if (mark?.rows.length === 1) { goto(mark.rows[0].href); return; }
		picked = picked === k ? '' : k;
	}
	const fmtDay = (k) => {
		const d = new Date(`${k}T12:00:00`);
		return `${d.toLocaleDateString('de-AT', { weekday: 'short' })}, ${d.getDate()}.${d.getMonth() + 1}.`;
	};
	const rowName = (r) => (r.act ? activityLabel(r.act.type) : routineLabel(r.name));
</script>

<section class="cal card" data-testid="month-calendar">
	{#if !month}<div class="chead">
		<button type="button" class="nav" aria-label="Vormonat" onclick={() => shift(-1)}><ChevronLeft aria-hidden="true" /></button>
		<h2 class="ctitle" aria-live="polite">{monthTitle(y, m)}</h2>
		<button type="button" class="nav" aria-label="Nächster Monat" disabled={atNow} onclick={() => shift(1)}><ChevronRight aria-hidden="true" /></button>
	</div>{/if}
	<div class="grid" role="group" aria-label={monthTitle(y, m)}>
		{#each WEEKDAYS as w (w)}<span class="wd" aria-hidden="true">{w}</span>{/each}
		{#each weeks as week, wi (wi)}
			{#each week as d, di (di)}
				{#if !d}
					<span class="day out" aria-hidden="true"></span>
				{:else if dayKey(d) > todayKey}
					<!-- künftige Tage einer Pause ebenso gestreift, damit Kalender und Liste denselben Zeitraum zeigen (S-016) -->
					<span class="day future" class:paused={!!pauseDay(dayKey(d))} data-hatch={pauseDay(dayKey(d)) ? '' : undefined} aria-hidden="true"><span class="num">{d.getDate()}</span></span>
				{:else}
					{@const mk = marks.get(dayKey(d))}
					{@const pz = pauseDay(dayKey(d))}
					<button type="button" class="day" class:today={dayKey(d) === todayKey} class:sel={picked === dayKey(d)} class:paused={!!pz} data-paused={pz ? '' : undefined} data-hatch={pz ? '' : undefined} aria-label={dayLabel(d, mk, pz ? pauseWord(pz) : '')} aria-expanded={mk?.rows.length === 1 ? undefined : picked === dayKey(d)} data-day={dayKey(d)} onclick={() => pick(d)}>
						<span class="num">{d.getDate()}</span>
						<span class="dots" aria-hidden="true">
							{#if mk?.kraft}<span class="dot k"></span>{/if}
							{#if mk?.ausdauer}<span class="dot a"></span>{/if}
							{#if mk?.outside}<span class="dot o"></span>{/if}
							{#if mk?.pending}<CloudUpload class="pend" />{/if}
						</span>
					</button>
				{/if}
			{/each}
		{/each}
	</div>
	<!-- Punkte erklärt, nur die Arten, die der Monat zeigt (V-015) -->
	{#if legend.length || hasPause}<ul class="leg" aria-label="Zeichen im Kalender">{#each legend as [k, text] (k)}<li><span class="dot {k}" aria-hidden="true"></span>{text}</li>{/each}{#if hasPause}<li><span class="hatch" aria-hidden="true"></span>Pause</li>{/if}</ul>{/if}
	{#if !month}<p class="cline" data-testid="month-line">{line}</p>{/if}
	{#if picked}
		<div class="pick" data-testid="day-pick">
			{#if pickedMark}
				<p class="phead">{fmtDay(picked)}{#if pickedPause}{' · '}{pauseWord(pickedPause)}{/if}</p>
				<ul class="plist">
					{#each pickedMark.rows as r (r.href)}<li><a href={r.href}>{rowName(r)}<ChevronRight class="pchev" aria-hidden="true" /></a></li>{/each}
				</ul>
			{:else}
				<p class="pnone">{fmtDay(picked)}: {pickedPause ? pauseWord(pickedPause) : 'Keine Einheit'}{' · '}<a class="tl-textbtn" href={withFrom(`/einheiten/bearbeiten?neu&tag=${picked}`, from)}>Nachtragen</a></p>
			{/if}
		</div>
	{/if}
</section>

<style>
	.cal { margin-top: var(--section-gap); }
	.chead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.ctitle { margin: 0; font-size: var(--fs-xl); font-weight: 600; }
	.nav { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 999px; background: transparent; color: var(--foreground); }
	.nav:disabled { color: var(--muted-foreground); opacity: 0.4; }
	.nav :global(svg) { width: 22px; height: 22px; }
	.grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; margin-top: 4px; }
	.wd { text-align: center; font-size: var(--fs-xs); color: var(--muted-foreground); padding: 4px 0; }
	.day { display: grid; justify-items: center; align-content: center; gap: 2px; min-height: 44px; min-width: 0; padding: 2px 0; border: 0; border-radius: var(--radius-md, 10px); background: transparent; color: var(--foreground); font: inherit; }
	.day.future, .day.out { color: var(--muted-foreground); opacity: 0.5; }
	.day.today .num { font-weight: 700; color: var(--primary-ink); }
	.hatch { width: 16px; height: 12px; border: 1px solid var(--border); border-radius: 4px; }
	.day.paused, .hatch { background: repeating-linear-gradient(135deg, var(--muted) 0 4px, transparent 4px 8px); }
	@media (hover: hover) and (pointer: fine) { .day.paused:hover { background-color: var(--hover-tint); } }
	.day.sel { background: var(--accent); }
	.num { font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
	.dots { display: flex; gap: 3px; align-items: center; height: 10px; }
	.dot { width: 7px; height: 7px; border-radius: 50%; }
	.dot.k { background: var(--primary); }
	.dot.a { background: var(--info); }
	.dot.o { border: 1.5px solid var(--info); }
	.dots :global(.pend) { width: 10px; height: 10px; color: var(--muted-foreground); }
	.leg { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 8px 0 0; padding: 0; list-style: none; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.leg li { display: inline-flex; align-items: center; gap: 6px; }
	.cline { margin: 10px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.pick { margin-top: 8px; border-top: 1px solid var(--border); padding-top: 8px; }
	.phead { margin: 0 0 4px; font-size: var(--fs-md); font-weight: 600; }
	.plist { list-style: none; margin: 0; padding: 0; }
	.plist a { display: flex; align-items: center; justify-content: space-between; min-height: 44px; color: var(--foreground); text-decoration: none; font-size: var(--fs-base); }
	.plist :global(.pchev) { width: 18px; height: 18px; color: var(--info-ink); }
	.pnone { margin: 0; display: flex; align-items: center; gap: 4px; flex-wrap: wrap; font-size: var(--fs-base); }
	.pnone a { min-height: 44px; display: inline-flex; align-items: center; }
</style>
