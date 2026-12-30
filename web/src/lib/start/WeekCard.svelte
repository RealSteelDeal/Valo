<script>
	import MonthBars from '$lib/MonthBars.svelte';
	import * as Card from '$lib/components/ui/card';
	import WeekRings from '$lib/WeekRings.svelte';
	import WeekStrip from '$lib/WeekStrip.svelte';
	import InfoButton from '$lib/InfoButton.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { einheiten } from '$lib/monthStats';
	import { stripState } from '$lib/today';
	import { useStart } from './context.js';

	// Karte „Diese Woche“ auf Start: Kraft und Ausdauer gegen das Soll, Kalenderzeile, Pause. Zustand und Abläufe kommen aus der Seite (context.js).
	const st = useStart();
	const { STATUS_ICON } = st;
	const week = $derived(st.week);
	const days = $derived(st.days);
	const states = $derived(days.map((d) => stripState(d)));
	const usedBefore = $derived(st.usedBefore);
	const fresh = $derived(st.fresh);
	const pline = $derived(st.pline);
	const sub = $derived(st.sub);
	const restDay = $derived(st.restDay);
	const rings = $derived(st.rings);
	const wstatus = $derived(st.wstatus);
	const wline = $derived(st.wline);
	const briskOpen = $derived(st.briskOpen);
	const monthRowStart = $derived(st.monthRowStart);
</script>

<Card.Root class="week gap-3 py-(--card-pad)" aria-labelledby="week-title" data-week={week?.key}>
	<Card.Header class="whead px-(--card-pad)">
		<!-- Titel führt in den Verlauf, die Tage öffnen das Tag-Sheet (L-S01): kein gestreckter Link mehr über die Karte -->
		<Card.Title><h2 id="week-title" class="tl-card-title"><a class="wlink" href="/verlauf">Diese Woche<ChevronRight class="wchev" aria-hidden="true" /><span class="sr-only">{' – Verlauf'}</span></a></h2></Card.Title>
	</Card.Header>
	<Card.Content class="grid gap-3 px-(--card-pad)">
		<WeekStrip {days} paused={st.pdays} onpick={(i) => (st.dayOpen = i)} />
		<!-- Legende der Tageskreise (Prüfung C7) nur in der ersten Woche mit Einheiten; danach kennt man die Zeichen (S29).
		     Screenreader hören es ohnehin am Tag. -->
		{#if !usedBefore && days.some((d) => d.planned || d.kind)}
			<p class="dlegend" aria-hidden="true">
				{#if days.some((d) => d.planned === 'kraft')}<span class="lg" data-lg="kraft">Kraft geplant</span>{/if}
				{#if days.some((d) => d.planned === 'ausdauer')}<span class="lg" data-lg="ausdauer">Ausdauer geplant</span>{/if}
				<span class="lg" data-lg="done">erledigt</span>
				{#if states.some((x) => x.state === 'early')}<span class="lg" data-lg="early">an einem anderen Tag erledigt</span>{/if}
				{#if states.some((x) => x.also)}<span class="lg" data-lg="also">andere Einheit gemacht</span>{/if}
			</p>
		{/if}
		{#if fresh}
			<!-- steht der Plan schon als Satz im Kopf, nicht noch einmal (Ebene 1, Regel 8) -->
			{#if pline && !sub && !restDay}<p class="wline" data-testid="week-line">{pline}</p>{/if}
		{:else if rings || wstatus.length}
			<!-- ganz pausierte Woche (Soll 0, Wochenplanung neu 20. 12. 2026): ohne Ringe, aber mit Serie und Pause -->
			<!-- Ringe (Variante C): außen Kraft, innen Ausdauer; daneben Werte und Stand mit Serie als Zeilen (18. 12. 2026) -->
			<div class="wrings">
				<!-- leerer grauer Ring erst, wenn er etwas zeigt: ein Wert dieser Woche; Serie und Pause stehen seit 18. 12. 2026
				     als Zeile daneben, nicht mehr in der Ringmitte (vorher S29), deshalb `show={false}` -->
				{#if rings?.kraft || rings?.ausdauer}<WeekRings {rings} show={false} />{/if}
				<div class="wlegend">
					{#if wline.length}<p class="wline" data-testid="week-line">{#each wline as part, i (i)}<span class="nw" data-part={part.startsWith('Ausdauer') ? 'zone2' : 'kraft'}><span class="num">{part}</span>{#if part.startsWith('Ausdauer') && week?.extra > 0}<InfoButton small kind="info" title="zügig zählt doppelt" controls="brisk-bubble" bind:open={() => briskOpen, (v) => (st.briskOpen = v)} />{/if}</span>{#if i < wline.length - 1}<span class="sr-only">{' · '}</span>{/if}{/each}</p>{/if}
					{#if briskOpen && week?.extra > 0}<div class="tl-bubble" id="brisk-bubble"><b class="tl-bubble-title">Was zählt doppelt?</b>Zügige Ausdauer-Minuten zählen doppelt zum Soll. Welche das waren, steht im Verlauf.</div>{/if}
					{#if wstatus.length}
						<ul class="wstat" data-testid="week-status">
							{#each wstatus as l (l.icon + l.text)}
								{@const Icon = STATUS_ICON[l.icon]}
								{@const m = /^(\d+)(.*)$/s.exec(l.text)}
								<li data-icon={l.icon}><span class="wsi"><Icon aria-hidden="true" /></span><span class="wst">{#if m}<span class="wsn">{m[1]}</span>{m[2]}{:else}{l.text}{/if}</span></li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>
			{#if monthRowStart}
				<a class="mrow" href="/verlauf#deine-zahlen" data-testid="month-row-start">
					<MonthBars values={monthRowStart.bars} cur={monthRowStart.bars.length - 1} grow />
					<span class="ctx"><b>{einheiten(monthRowStart.n)} im {monthRowStart.name}</b>{#if monthRowStart.compare}<small>{monthRowStart.compare}</small>{/if}</span>
					<ChevronRight class="cchev" aria-hidden="true" />
				</a>
			{/if}
		{/if}

	</Card.Content>
</Card.Root>

<style>
	/* Die ganze Karte ist der Link zur Auswertung (gestreckter Link über den Titel, V12 b) */
	/* Trefferfläche des Links selbst ≥ 44 px, ohne die Kopfzeile zu vergrößern */
	.wlink { display: inline-flex; align-items: center; gap: 2px; min-height: 44px; margin: -12px 0; color: inherit; text-decoration: none; }
	.dlegend { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: -4px 0 0; font-size: var(--fs-xs); color: var(--muted-foreground); }
	.lg { display: inline-flex; align-items: center; gap: 5px; }
	.lg::before { content: ''; width: 10px; height: 10px; border-radius: 50%; border: 2px dashed var(--primary); box-sizing: border-box; }
	.lg[data-lg='ausdauer']::before { border-color: var(--info); }
	.lg[data-lg='done']::before { border-style: solid; border-color: var(--primary); background: var(--primary-soft); }
	.lg[data-lg='early']::before { border-style: solid; }
	.lg[data-lg='also']::before { width: 8px; height: 8px; border: 1px solid var(--primary); background: var(--primary-soft); }
	.wline { margin: 0; font-size: var(--fs-base); line-height: 1.4; color: var(--foreground); }
	/* Ringe (Variante C): Werte auf zwei Zeilen in der Ringfarbe, darunter der Satz */
	.wrings { display: flex; align-items: center; gap: 12px; }
	.wlegend { flex: 1; min-width: 0; display: grid; gap: 3px; }
	.wrings .wline { display: grid; gap: 2px; font-size: var(--fs-md); font-weight: 600; line-height: 1.3; }
	.wrings .wline [data-part='kraft'] { color: var(--primary-ink); }
	.wrings .wline [data-part='zone2'] { display: flex; align-items: center; gap: 6px; color: var(--info-ink); }
	/* zwei Zeilen mit Icon (18. 12. 2026): Stand in --success-ink bzw. --primary-ink, Serie mit Flamme in --record-ink */
	.wstat { list-style: none; margin: 2px 0 0; padding: 0; display: grid; gap: 2px; font-size: var(--fs-sm); line-height: 1.35; color: var(--foreground); }
	.wstat li { display: flex; align-items: center; gap: 6px; min-width: 0; }
	.wsi { display: inline-grid; place-items: center; flex: none; border-radius: 50%; }
	.wsi :global(svg) { width: 16px; height: 16px; }
	.wstat [data-icon='done'] .wsi { color: var(--success-ink); }
	.wstat [data-icon='kraft'] .wsi { color: var(--primary-ink); }
	.wstat [data-icon='flame'] .wsi { color: var(--record-ink); }
	.wstat [data-icon='pause'] { color: var(--muted-foreground); }
	.wsn { font-variant-numeric: tabular-nums; }
	.mrow { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); padding-top: 10px; border-top: 1px solid var(--border); color: var(--foreground); text-decoration: none; }
	.mrow :global(.cchev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.ctx { flex: 1; display: grid; gap: 2px; min-width: 0; }
	.ctx b { font-size: var(--fs-base); }
	.ctx small { font-size: var(--fs-sm); line-height: 1.35; color: var(--muted-foreground); }
	/* Hauptaktion fest unten im Sheet (Ebene 2), wie .pbar */
	.nw { white-space: nowrap; }
</style>
