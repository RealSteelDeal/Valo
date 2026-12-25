<script>
	// Monatskalender für einen Zeitraum (Pause, eigener Zeitraum; Wochenplanung neu 20. 12. 2026): erster Tipp = Beginn,
	// zweiter Tipp = Ende (ein früherer Tag beginnt neu). Montag zuerst, Punkte = geplante Termine, roter Punkt = Feiertag,
	// gestreift = schon pausiert. Tage außerhalb von `min`–`max` sind gesperrt. Pfeile blättern den Monat.
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { dayKey } from './phase.js';
	import { weekdayMon } from './dates.js';
	import { weekdayDay } from './progressField.js';

	/** from/to: YYYY-MM-DD bzw. ''; mark(key) → { planned: n, holiday: '', paused: bool }; onpick(key). */
	let { from = '', to = '', min, max, today, mark = () => ({}), onpick } = $props();

	const MONTHS = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
	const HEAD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
	const toDate = (k) => {
		const [y, m, d] = k.split('-').map(Number);
		return new Date(y, m - 1, d);
	};
	let month = $state(null);
	$effect.pre(() => {
		if (month == null) {
			const d = toDate(from || today);
			month = new Date(d.getFullYear(), d.getMonth(), 1);
		}
	});
	const first = $derived(month || new Date());
	const minMonth = $derived(toDate(min));
	const maxMonth = $derived(toDate(max));
	const canPrev = $derived(first > new Date(minMonth.getFullYear(), minMonth.getMonth(), 1));
	const canNext = $derived(first < new Date(maxMonth.getFullYear(), maxMonth.getMonth(), 1));
	const cells = $derived.by(() => {
		const out = [];
		const lead = weekdayMon(first);
		for (let i = 0; i < lead; i++) out.push(null);
		const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
		for (let d = 1; d <= n; d++) out.push(dayKey(new Date(first.getFullYear(), first.getMonth(), d)));
		return out;
	});
	const shift = (n) => (month = new Date(first.getFullYear(), first.getMonth() + n, 1));
	function label(k, m) {
		const parts = [weekdayDay(k)];
		if (k === from) parts.push('Beginn');
		if (k === to && to !== from) parts.push('Ende');
		else if (from && to && k > from && k < to) parts.push('im Zeitraum');
		if (m.planned) parts.push(m.planned === 1 ? '1 Termin' : `${m.planned} Termine`);
		if (m.holiday) parts.push(m.holiday);
		if (m.paused) parts.push('schon pausiert');
		if (m.trained) parts.push('trainiert');
		return parts.join(', ');
	}
</script>

<div class="rcal" data-testid="range-calendar">
	<div class="rhead">
		<button type="button" class="nav" aria-label="Voriger Monat" disabled={!canPrev} onclick={() => shift(-1)}><ChevronLeft aria-hidden="true" /></button>
		<b aria-live="polite">{MONTHS[first.getMonth()]} {first.getFullYear()}</b>
		<button type="button" class="nav" aria-label="Nächster Monat" disabled={!canNext} onclick={() => shift(1)}><ChevronRight aria-hidden="true" /></button>
	</div>
	<div class="grid" role="group" aria-label="Zeitraum wählen">
		{#each HEAD as h (h)}<span class="wd" aria-hidden="true">{h}</span>{/each}
		{#each cells as k, i (k || `x${i}`)}
			{#if k}
				{@const m = mark(k)}
				<button type="button" class="day" disabled={k < min || k > max || m.trained} aria-label={label(k, m)}
					data-day={k} data-edge={k === from || k === to ? '' : undefined} data-in={from && to && k > from && k < to ? '' : undefined}
					data-today={k === today ? '' : undefined} data-paused={m.paused ? '' : undefined} onclick={() => onpick?.(k)}>
					<span class="num">{Number(k.slice(8))}</span>
					<span class="dots" aria-hidden="true">{#if m.planned}<i class="pd"></i>{/if}{#if m.holiday}<i class="hd"></i>{/if}</span>
				</button>
			{:else}
				<span></span>
			{/if}
		{/each}
	</div>
</div>

<style>
	.rcal { display: grid; gap: 6px; }
	.rhead { display: grid; grid-template-columns: 44px 1fr 44px; align-items: center; text-align: center; }
	.rhead b { font-size: var(--fs-base); font-weight: 700; }
	.nav { width: 44px; height: 44px; display: grid; place-items: center; border: 0; background: transparent; color: var(--foreground); }
	.nav:disabled { opacity: .35; }
	.nav :global(svg) { width: 20px; height: 20px; }
	.grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); row-gap: 2px; }
	.wd { font-size: var(--fs-xs); font-weight: 600; color: var(--muted-foreground); text-align: center; padding-bottom: 2px; }
	.day { min-height: 44px; display: grid; justify-items: center; align-content: center; gap: 2px; border: 0; border-radius: var(--radius-control); background: transparent; color: var(--foreground); font: inherit; font-variant-numeric: tabular-nums; }
	.day:disabled { color: var(--muted-foreground); opacity: .45; }
	.num { font-size: var(--fs-md); line-height: 1; }
	.dots { height: 5px; display: flex; gap: 3px; }
	.dots i { width: 5px; height: 5px; border-radius: 50%; }
	.pd { background: var(--muted-foreground); }
	.hd { background: var(--destructive); }
	[data-today] .num { font-weight: 800; text-decoration: underline; text-underline-offset: 3px; }
	[data-paused] { background: repeating-linear-gradient(135deg, var(--muted) 0 3px, transparent 3px 6px); }
	[data-in] { background: var(--primary-soft); color: var(--primary-ink); border-radius: 0; }
	[data-edge] { background: var(--primary); color: var(--primary-foreground); font-weight: 700; }
	[data-edge] .pd { background: var(--primary-foreground); }
</style>
